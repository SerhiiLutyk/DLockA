//! Розбір одного матчу та зведена статистика. Усі висновки - прозорі правила, без AI.

use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeSet, HashMap};

const LANE_CHECK_S: i64 = 540;
const EARLY_S: i64 = 600;
/// Половина сторони квадрата мінімапи в ігрових координатах.
const MAP_RADIUS: f64 = 10752.0;

const MISTAKES: [(&str, &str, &str); 9] = [
    ("lane_lost", "Програна лінія", "Грай обережніше з першими хвилями: забирай душі й деніай, не розмінюйся без переваги."),
    ("early_deaths", "Багато смертей на лінії", "До 10-ї хвилини відходь при низькому HP і не пуш без видимості ворогів."),
    ("too_many_deaths", "Забагато смертей", "Перед заходом уперед перевір, де вороги і чи є шлях назад."),
    ("solo_deaths", "Смерті поодинці", "Не фарми глибоко на чужій половині без команди."),
    ("costly_death", "Смерть, після якої втратили об'єкт", "У пізній грі не помирай перед боєм за Walker чи мід-боса: твій респавн занадто довгий."),
    ("low_farm", "Слабкий фарм", "Між боями забирай хвилі та нейтральні табори, не стій без діла."),
    ("low_damage", "Мало урону по героях", "Частіше приєднуйся до боїв і бий з безпечної позиції."),
    ("low_objective", "Мало урону по об'єктах", "Після виграного бою одразу йди на Guardian / Walker."),
    ("low_accuracy", "Низька точність", "Потренуй приціл у Sandbox перед грою."),
];

#[derive(Deserialize, Clone)]
pub struct Hero {
    pub name: String,
}

#[derive(Deserialize, Serialize, Clone)]
pub struct Item {
    pub name: String,
    pub tier: Option<i64>,
    pub cost: Option<i64>,
    pub slot: Option<String>,
}

pub type Heroes = HashMap<i64, Hero>;
pub type Items = HashMap<i64, Item>;
/// hero_id -> метрика -> {"percentile10": .., "percentile50": ..}
pub type Bench = HashMap<i64, Value>;

#[derive(Serialize, Clone)]
pub struct Mistake {
    pub code: &'static str,
    pub title: &'static str,
    pub advice: &'static str,
    pub detail: String,
}

#[derive(Serialize, Clone)]
pub struct Metrics {
    pub net_worth_per_min: f64,
    pub player_damage_per_min: f64,
    pub boss_damage_per_min: f64,
    pub deaths: i64,
    pub kills_plus_assists: i64,
    pub last_hits: i64,
    pub denies: i64,
    pub accuracy: Option<f64>,
}

impl Metrics {
    fn get(&self, key: &str) -> Option<f64> {
        match key {
            "net_worth_per_min" => Some(self.net_worth_per_min),
            "player_damage_per_min" => Some(self.player_damage_per_min),
            "boss_damage_per_min" => Some(self.boss_damage_per_min),
            "deaths" => Some(self.deaths as f64),
            "kills_plus_assists" => Some(self.kills_plus_assists as f64),
            "last_hits" => Some(self.last_hits as f64),
            "denies" => Some(self.denies as f64),
            "accuracy" => self.accuracy,
            _ => None,
        }
    }
}

#[derive(Serialize, Clone)]
pub struct Point {
    pub t: i64,
    pub diff: i64,
    pub me: i64,
}

#[derive(Serialize, Clone)]
pub struct Row {
    pub account_id: i64,
    pub hero_id: i64,
    pub hero: String,
    pub ally: bool,
    pub me: bool,
    pub lane: i64,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub souls: i64,
    pub damage: i64,
    pub obj_damage: i64,
    pub healing: i64,
    pub last_hits: i64,
    pub denies: i64,
    pub level: i64,
    pub taken: i64,
    pub accuracy: Option<f64>,
    /// Душі на момент перевірки лінії (9:00).
    pub lane_souls: i64,
    /// 1 - MVP матчу, 2 і 3 - ключові гравці (оцінка самої гри).
    pub mvp: Option<i64>,
    /// Предмети, що лишились наприкінці матчу.
    pub items: Vec<Item>,
}

#[derive(Serialize, Clone)]
pub struct Lane {
    pub heroes: Vec<String>,
    pub diff: i64,
    pub mine: bool,
}

#[derive(Serialize, Clone)]
pub struct Fight {
    pub t: i64,
    pub lost_us: i64,
    pub lost_them: i64,
    pub first: String,
    pub first_ours: bool,
    pub first_me: bool,
    pub objectives: Vec<&'static str>,
}

#[derive(Serialize, Clone)]
pub struct Buy {
    pub t: i64,
    pub id: i64,
    pub sold: i64,
    #[serde(flatten)]
    pub item: Item,
}

/// Місце смерті на мінімапі (0..1); своя база завжди внизу.
#[derive(Serialize, Clone)]
pub struct Spot {
    pub t: i64,
    pub x: f64,
    pub y: f64,
    /// Герой, що вбив; None - крипи, вежа тощо.
    pub killer: Option<String>,
}

#[derive(Serialize, Clone)]
pub struct Match {
    pub match_id: i64,
    pub start: i64,
    pub duration: i64,
    pub won: bool,
    pub hero_id: i64,
    pub hero: String,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub souls: i64,
    pub lane_diff: i64,
    pub metrics: Metrics,
    pub mistakes: Vec<Mistake>,
    pub team_notes: Vec<String>,
    pub timeline: Vec<Point>,
    pub board: Vec<Row>,
    pub lanes: Vec<Lane>,
    pub fights: Vec<Fight>,
    pub build: Vec<Buy>,
    pub death_times: Vec<i64>,
    pub death_spots: Vec<Spot>,
}

fn int(v: &Value, key: &str) -> i64 {
    v[key].as_i64().or_else(|| v[key].as_f64().map(|f| f as i64)).unwrap_or(0)
}

fn list<'a>(v: &'a Value, key: &str) -> &'a [Value] {
    v[key].as_array().map(Vec::as_slice).unwrap_or(&[])
}

fn fmt_time(s: i64) -> String {
    format!("{}:{:02}", s / 60, s % 60)
}

/// 12345 -> «12 345» (нерозривний пробіл, як у інтерфейсі).
fn fmt_num(n: i64) -> String {
    let digits = n.unsigned_abs().to_string();
    let mut out = String::from(if n < 0 { "−" } else { "" });
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push('\u{a0}');
        }
        out.push(c);
    }
    out
}

/// 1 смерть, 2 смерті, 5 смертей
fn deaths_word(n: i64) -> &'static str {
    match (n % 10, n % 100) {
        (_, 11..=14) => "смертей",
        (1, _) => "смерть",
        (2..=4, _) => "смерті",
        _ => "смертей",
    }
}

/// Втрачені об'єкти без повторів: «об'єкт бази ×2».
fn counted(names: &[&str]) -> String {
    let mut seen: Vec<(&str, usize)> = Vec::new();
    for &name in names {
        match seen.iter_mut().find(|s| s.0 == name) {
            Some(s) => s.1 += 1,
            None => seen.push((name, 1)),
        }
    }
    seen.iter().map(|&(name, n)| if n > 1 { format!("{name} ×{n}") } else { name.to_string() }).collect::<Vec<_>>().join(", ")
}

/// Останній знімок статистики не пізніше моменту t.
fn stat_at(player: &Value, t: i64) -> &Value {
    list(player, "stats").iter().filter(|s| int(s, "time_stamp_s") <= t).last().unwrap_or(&Value::Null)
}

fn deaths_of(player: &Value) -> &[Value] {
    list(player, "death_details")
}

/// Смерті (час, команда, слот) з паузою до 20 с між ними; бій - якщо їх щонайменше три.
fn teamfights(players: &[Value]) -> Vec<Vec<(i64, i64, i64)>> {
    let mut deaths: Vec<(i64, i64, i64)> = players
        .iter()
        .flat_map(|p| deaths_of(p).iter().map(move |d| (int(d, "game_time_s"), int(p, "team"), int(p, "player_slot"))))
        .collect();
    deaths.sort();
    let mut groups: Vec<Vec<(i64, i64, i64)>> = Vec::new();
    for d in deaths {
        match groups.last_mut() {
            Some(g) if d.0 - g[g.len() - 1].0 <= 20 => g.push(d),
            _ => groups.push(vec![d]),
        }
    }
    groups.retain(|g| g.len() >= 3);
    groups
}

fn objective_name(o: &Value) -> &'static str {
    match int(o, "team_objective_id") {
        1..=4 => "Guardian",
        5..=8 => "Walker",
        _ => "об'єкт бази",
    }
}

fn mistake(code: &str, detail: String) -> Mistake {
    let (code, title, advice) = *MISTAKES.iter().find(|m| m.0 == code).expect("відомий код помилки");
    Mistake { code, title, advice, detail }
}

pub fn analyze_match(meta: &Value, account_id: i64, heroes: &Heroes, items: &Items, bench: &Bench) -> Option<Match> {
    let info = &meta["match_info"];
    let players = list(info, "players");
    let me = players.iter().find(|p| int(p, "account_id") == account_id)?;
    if list(me, "stats").is_empty() {
        return None;
    }
    let duration = int(info, "duration_s");
    let minutes = (duration as f64 / 60.0).max(1.0);
    let team = int(me, "team");
    let enemy = 1 - team;
    let won = info["winning_team"].as_i64() == Some(team);
    let last = stat_at(me, duration);
    let lane_t = LANE_CHECK_S.min(duration);
    let my_slot = int(me, "player_slot");
    let my_lane_id = int(me, "assigned_lane");
    let hero_name = |id: i64| heroes.get(&id).map(|h| h.name.clone()).unwrap_or_else(|| "?".into());

    let lane_souls = |t: i64, lane: i64| -> f64 {
        let values: Vec<i64> = players
            .iter()
            .filter(|p| int(p, "team") == t && int(p, "assigned_lane") == lane)
            .map(|p| int(stat_at(p, lane_t), "net_worth"))
            .collect();
        if values.is_empty() { 0.0 } else { values.iter().sum::<i64>() as f64 / values.len() as f64 }
    };

    let shots = int(last, "shots_hit") + int(last, "shots_missed");
    let metrics = Metrics {
        net_worth_per_min: int(me, "net_worth") as f64 / minutes,
        player_damage_per_min: int(last, "player_damage") as f64 / minutes,
        boss_damage_per_min: int(last, "boss_damage") as f64 / minutes,
        deaths: int(me, "deaths"),
        kills_plus_assists: int(me, "kills") + int(me, "assists"),
        last_hits: int(me, "last_hits"),
        denies: int(me, "denies"),
        accuracy: (shots > 0).then(|| int(last, "shots_hit") as f64 / shots as f64),
    };

    let mut mistakes = Vec::new();

    let my_lane = int(stat_at(me, lane_t), "net_worth");
    let their_lane = lane_souls(enemy, my_lane_id);
    let lane_diff = if their_lane > 0.0 { my_lane as f64 - their_lane } else { 0.0 };
    if their_lane > 0.0 && (my_lane as f64) < their_lane * 0.85 {
        mistakes.push(mistake("lane_lost", format!(
            "На {} у тебе {} душ, у суперників по лінії в середньому {}.",
            fmt_time(lane_t), fmt_num(my_lane), fmt_num(their_lane as i64)
        )));
    }

    let my_deaths: Vec<i64> = deaths_of(me).iter().map(|d| int(d, "game_time_s")).collect();
    let early: Vec<String> = my_deaths.iter().filter(|&&t| t <= EARLY_S).map(|&t| fmt_time(t)).collect();
    if early.len() >= 3 {
        mistakes.push(mistake("early_deaths", format!("Смерті: {}", early.join(", "))));
    }

    let top = bench.get(&int(me, "hero_id")).unwrap_or(&Value::Null);
    let pct = |metric: &str, key: &str| top[metric][key].as_f64();

    if let Some(limit) = pct("deaths", "percentile75") {
        if metrics.deaths as f64 > limit && metrics.deaths >= 6 {
            mistakes.push(mistake("too_many_deaths", format!(
                "{} {}; 75% топ-гравців на цьому герої мають не більше {:.0}.", metrics.deaths, deaths_word(metrics.deaths), limit
            )));
        }
    }

    let all_deaths: Vec<(i64, i64)> = players
        .iter()
        .flat_map(|p| deaths_of(p).iter().map(move |d| (int(d, "game_time_s"), int(p, "player_slot"))))
        .collect();
    let solo: Vec<i64> = my_deaths
        .iter()
        .copied()
        .filter(|&mine| !all_deaths.iter().any(|&(t, slot)| (t - mine).abs() <= 15 && slot != my_slot))
        .collect();
    if solo.len() >= 3 {
        let times: Vec<String> = solo.iter().take(6).map(|&t| fmt_time(t)).collect();
        mistakes.push(mistake("solo_deaths", format!("{} {} без бою поруч: {}", solo.len(), deaths_word(solo.len() as i64), times.join(", "))));
    }

    let lost: Vec<&Value> = list(info, "objectives")
        .iter()
        .filter(|o| o["team"].as_i64() == Some(team) && int(o, "destroyed_time_s") > 0)
        .collect();
    let mut costly = Vec::new();
    for d in deaths_of(me) {
        let t = int(d, "game_time_s");
        // лише якщо ти загинув одним із перших і матч після цього не закінчився одразу
        let before = players
            .iter()
            .filter(|p| int(p, "team") == team)
            .flat_map(deaths_of)
            .filter(|&x| !std::ptr::eq(x, d) && (0..=20).contains(&(t - int(x, "game_time_s"))))
            .count();
        if t >= 1200 && before <= 1 {
            let end = t + int(d, "death_duration_s").max(30);
            let obj = lost.iter().find(|o| {
                let at = int(o, "destroyed_time_s");
                t <= at && at <= end && at < duration - 15
            });
            if let Some(o) = obj {
                costly.push(format!("{} → втратили {}", fmt_time(t), objective_name(o)));
            }
        }
    }
    if !costly.is_empty() {
        costly.truncate(5);
        mistakes.push(mistake("costly_death", costly.join(", ")));
    }

    for (code, metric, value, label) in [
        ("low_farm", "net_worth_per_min", metrics.net_worth_per_min, "душ за хвилину"),
        ("low_damage", "player_damage_per_min", metrics.player_damage_per_min, "урону за хвилину"),
        ("low_objective", "boss_damage_per_min", metrics.boss_damage_per_min, "урону по об'єктах за хвилину"),
    ] {
        if let Some(low) = pct(metric, "percentile10") {
            if value < low {
                mistakes.push(mistake(code, format!("{value:.0} {label}; у 90% топ-гравців на цьому герої більше {low:.0}.")));
            }
        }
    }
    if let (Some(low), Some(acc)) = (pct("accuracy", "percentile10"), metrics.accuracy) {
        if acc < low {
            mistakes.push(mistake("low_accuracy", format!("{:.0}%; у 90% топ-гравців більше {:.0}%.", acc * 100.0, low * 100.0)));
        }
    }

    // ---- команда ----
    let times: BTreeSet<i64> = players
        .iter()
        .flat_map(|p| list(p, "stats").iter().map(|s| int(s, "time_stamp_s")))
        .collect();
    let mut timeline = vec![Point { t: 0, diff: 0, me: 0 }];
    for t in times {
        let mut sums = [0i64; 2];
        for p in players {
            let k = int(p, "team");
            if k == 0 || k == 1 {
                sums[k as usize] += int(stat_at(p, t), "net_worth");
            }
        }
        timeline.push(Point { t, diff: sums[team as usize] - sums[enemy as usize], me: int(stat_at(me, t), "net_worth") });
    }

    let mut team_notes = Vec::new();
    let lane_ids: BTreeSet<i64> = players.iter().map(|p| int(p, "assigned_lane")).collect();
    let mut lanes = Vec::new();
    for lane in lane_ids {
        let (ours, theirs) = (lane_souls(team, lane), lane_souls(enemy, lane));
        if ours > 0.0 && theirs > 0.0 {
            lanes.push(Lane {
                heroes: players
                    .iter()
                    .filter(|p| int(p, "team") == team && int(p, "assigned_lane") == lane)
                    .map(|p| hero_name(int(p, "hero_id")))
                    .collect(),
                diff: (ours - theirs) as i64,
                mine: lane == my_lane_id,
            });
        }
    }
    for lane in &lanes {
        if lane.diff < -1000 {
            team_notes.push(format!(
                "Лінія {} програна: {} душ на гравця на {}.", lane.heroes.join(" + "), fmt_num(lane.diff), fmt_time(lane_t)
            ));
        }
    }

    let peak = timeline.iter().fold(&timeline[0], |best, p| if p.diff > best.diff { p } else { best });
    if !won && peak.diff >= 5000 {
        team_notes.push(format!("Злита перевага: на {} команда вела на {} душ і програла.", fmt_time(peak.t), fmt_num(peak.diff)));
    }

    let mut fights = Vec::new();
    for g in teamfights(players) {
        let ours = g.iter().filter(|d| d.1 == team).count() as i64;
        let Some(first) = players.iter().find(|p| int(p, "player_slot") == g[0].2) else { continue };
        let (from, to) = (g[0].0, g[g.len() - 1].0 + 45);
        fights.push(Fight {
            t: from,
            lost_us: ours,
            lost_them: g.len() as i64 - ours,
            first: hero_name(int(first, "hero_id")),
            first_ours: int(first, "team") == team,
            first_me: int(first, "account_id") == account_id,
            objectives: lost
                .iter()
                .filter(|o| (from..=to).contains(&int(o, "destroyed_time_s")))
                .map(|o| objective_name(o))
                .collect(),
        });
    }
    let mut bad: Vec<&Fight> = fights.iter().filter(|f| f.lost_us - f.lost_them >= 2).collect();
    bad.sort_by_key(|f| f.lost_them - f.lost_us);
    for f in bad.into_iter().take(3) {
        let mut note = format!("Провальний бій на {}: втратили {}, забрали {}.", fmt_time(f.t), f.lost_us, f.lost_them);
        if f.first_ours {
            note += &format!(" Перша смерть: {}{}", f.first, if f.first_me { " (ти)." } else { "." });
        }
        if !f.objectives.is_empty() {
            note += &format!(" Далі втрачено: {}.", counted(&f.objectives));
        }
        team_notes.push(note);
    }
    for boss in list(info, "mid_boss") {
        if boss["team_claimed"].as_i64() == Some(enemy) {
            team_notes.push(format!("Мід-боса забрали вороги на {}.", fmt_time(int(boss, "destroyed_time_s"))));
        }
    }

    let mut board: Vec<Row> = players
        .iter()
        .map(|p| {
            let f = stat_at(p, duration);
            Row {
                account_id: int(p, "account_id"),
                hero_id: int(p, "hero_id"),
                hero: hero_name(int(p, "hero_id")),
                ally: int(p, "team") == team,
                me: int(p, "account_id") == account_id,
                lane: int(p, "assigned_lane"),
                kills: int(p, "kills"),
                deaths: int(p, "deaths"),
                assists: int(p, "assists"),
                souls: int(p, "net_worth"),
                damage: int(f, "player_damage"),
                obj_damage: int(f, "boss_damage"),
                healing: int(f, "player_healing"),
                last_hits: int(p, "last_hits"),
                denies: int(p, "denies"),
                level: int(p, "level"),
                taken: int(f, "player_damage_taken"),
                accuracy: {
                    let (hit, miss) = (int(f, "shots_hit"), int(f, "shots_missed"));
                    (hit + miss > 0).then(|| hit as f64 / (hit + miss) as f64)
                },
                lane_souls: int(stat_at(p, lane_t), "net_worth"),
                mvp: p["mvp_rank"].as_i64(),
                items: list(p, "items")
                    .iter()
                    .filter(|i| int(i, "sold_time_s") == 0)
                    .filter_map(|i| items.get(&int(i, "item_id")).cloned())
                    .collect(),
            }
        })
        .collect();
    board.sort_by_key(|r| (!r.ally, -r.souls));
    let worst = board.iter().filter(|r| r.ally).fold(None::<&Row>, |w, r| match w {
        Some(w) if w.deaths >= r.deaths => Some(w),
        _ => Some(r),
    });
    if let Some(w) = worst {
        if !won && w.deaths >= 8 {
            let tail = if w.me { " — це ти." } else { "." };
            team_notes.push(format!("Найбільше смертей у команді: {} ({}){}", w.hero, w.deaths, tail));
        }
    }

    let build = list(me, "items")
        .iter()
        .filter_map(|i| {
            let id = int(i, "item_id");
            items.get(&id).map(|item| Buy { t: int(i, "game_time_s"), id, sold: int(i, "sold_time_s"), item: item.clone() })
        })
        .collect();

    // друга команда дзеркалиться, щоб обидві сторони накладались одна на одну
    let side = if team == 0 { 1.0 } else { -1.0 };
    let death_spots: Vec<Spot> = deaths_of(me)
        .iter()
        .filter_map(|d| {
            let x = d["death_pos"]["x"].as_f64()?;
            let y = d["death_pos"]["y"].as_f64()?;
            let killer = d["killer_player_slot"]
                .as_i64()
                .and_then(|slot| players.iter().find(|p| int(p, "player_slot") == slot && int(p, "team") == enemy))
                .map(|p| hero_name(int(p, "hero_id")));
            Some(Spot {
                t: int(d, "game_time_s"),
                x: 0.5 + side * x / (2.0 * MAP_RADIUS),
                y: 0.5 - side * y / (2.0 * MAP_RADIUS),
                killer,
            })
        })
        .collect();

    Some(Match {
        match_id: int(info, "match_id"),
        start: int(info, "start_time"),
        duration,
        won,
        hero_id: int(me, "hero_id"),
        hero: hero_name(int(me, "hero_id")),
        kills: int(me, "kills"),
        deaths: int(me, "deaths"),
        assists: int(me, "assists"),
        souls: int(me, "net_worth"),
        lane_diff: lane_diff as i64,
        metrics,
        mistakes,
        team_notes,
        timeline,
        board,
        lanes,
        fights,
        build,
        death_times: my_deaths,
        death_spots,
    })
}

// ---------------- зведення ----------------

#[derive(Serialize)]
pub struct Record {
    pub games: usize,
    pub wins: usize,
    pub winrate: f64,
}

#[derive(Serialize)]
pub struct Named<T> {
    pub name: T,
    #[serde(flatten)]
    pub record: Record,
}

#[derive(Serialize)]
pub struct Totals {
    #[serde(flatten)]
    pub record: Record,
    pub kills: f64,
    pub deaths: f64,
    pub assists: f64,
    pub souls: f64,
    pub duration: f64,
    pub hours: f64,
}

#[derive(Serialize)]
pub struct Compare {
    pub key: &'static str,
    pub label: &'static str,
    pub you: f64,
    pub top: f64,
    pub diff: f64,
}

#[derive(Serialize, Clone)]
pub struct ItemRow {
    pub name: String,
    pub tier: Option<i64>,
    pub top: f64,
    pub you: f64,
    pub winrate: f64,
    pub buy: Option<f64>,
}

#[derive(Serialize)]
pub struct ItemGaps {
    pub missing: Vec<ItemRow>,
    pub extra: Vec<ItemRow>,
}

#[derive(Serialize)]
pub struct HeroSummary {
    pub hero_id: i64,
    pub hero: String,
    #[serde(flatten)]
    pub record: Record,
    pub souls: f64,
    pub deaths: f64,
    pub compare: Vec<Compare>,
    pub items: Option<ItemGaps>,
}

#[derive(Serialize, Clone)]
pub struct Recurring {
    pub code: &'static str,
    pub title: &'static str,
    pub advice: &'static str,
    pub count: usize,
    pub share: f64,
    pub recent: f64,
    pub wr_with: f64,
    pub wr_without: Option<f64>,
    pub last5: usize,
}

#[derive(Serialize)]
pub struct Trend {
    pub i: usize,
    pub winrate: f64,
    pub souls_min: f64,
    pub deaths: f64,
}

/// Одна зустріч з гравцем: як зіграв саме він.
#[derive(Serialize)]
pub struct Met {
    pub id: i64,
    pub ally: bool,
    pub hero: String,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
}

/// Гравець, який траплявся щонайменше у двох матчах.
#[derive(Serialize)]
pub struct Person {
    pub account_id: i64,
    pub name: Option<String>,
    pub games: usize,
    pub with_games: usize,
    pub with_wins: usize,
    pub vs_games: usize,
    pub vs_wins: usize,
    pub kills: f64,
    pub deaths: f64,
    pub assists: f64,
    pub souls: f64,
    pub damage: f64,
    pub heroes: Vec<(String, usize)>,
    /// від нових матчів до старих
    pub met: Vec<Met>,
}

/// matches - від старих до нових.
fn people(matches: &[&Match]) -> Vec<Person> {
    let mut seen: IndexMap<i64, Vec<(&Match, &Row)>> = IndexMap::new();
    for &m in matches.iter().rev() {
        for r in &m.board {
            if !r.me && r.account_id > 0 {
                seen.entry(r.account_id).or_default().push((m, r));
            }
        }
    }
    let mut out: Vec<Person> = seen
        .into_iter()
        .filter(|(_, group)| group.len() >= 2)
        .map(|(account_id, group)| {
            let count = |ally: bool| group.iter().filter(|(_, r)| r.ally == ally).count();
            let wins = |ally: bool| group.iter().filter(|(m, r)| r.ally == ally && m.won).count();
            let mean = |value: fn(&Row) -> i64| avg(group.iter().map(|(_, r)| value(r) as f64));
            let mut played: IndexMap<&str, usize> = IndexMap::new();
            for (_, r) in &group {
                *played.entry(r.hero.as_str()).or_default() += 1;
            }
            let mut heroes: Vec<(String, usize)> = played.into_iter().map(|(h, n)| (h.to_string(), n)).collect();
            heroes.sort_by(|a, b| b.1.cmp(&a.1));
            heroes.truncate(3);
            Person {
                account_id,
                name: None,
                games: group.len(),
                with_games: count(true),
                with_wins: wins(true),
                vs_games: count(false),
                vs_wins: wins(false),
                kills: mean(|r| r.kills),
                deaths: mean(|r| r.deaths),
                assists: mean(|r| r.assists),
                souls: mean(|r| r.souls),
                damage: mean(|r| r.damage),
                heroes,
                met: group
                    .iter()
                    .map(|(m, r)| Met {
                        id: m.match_id,
                        ally: r.ally,
                        hero: r.hero.clone(),
                        kills: r.kills,
                        deaths: r.deaths,
                        assists: r.assists,
                    })
                    .collect(),
            }
        })
        .collect();
    // стабільне сортування: при рівній кількості ігор вище ті, кого бачив нещодавно
    out.sort_by(|a, b| b.games.cmp(&a.games));
    out.truncate(100);
    out
}

#[derive(Serialize)]
pub struct Summary {
    pub people: Vec<Person>,
    pub totals: Totals,
    pub heroes: Vec<HeroSummary>,
    pub enemies: Vec<Named<String>>,
    pub lane_enemies: Vec<Named<String>>,
    pub allies: Vec<Named<String>>,
    pub mates: Vec<Named<i64>>,
    pub recurring: Vec<Recurring>,
    pub goals: Vec<Recurring>,
    pub hours: Vec<Named<String>>,
    pub streaks: Vec<Named<String>>,
    pub lengths: Vec<Named<String>>,
    pub trend: Vec<Trend>,
    pub window: usize,
    pub death_minutes: Vec<f64>,
}

fn record(matches: &[&Match]) -> Record {
    let games = matches.len();
    let wins = matches.iter().filter(|m| m.won).count();
    Record { games, wins, winrate: if games > 0 { wins as f64 / games as f64 } else { 0.0 } }
}

fn avg(values: impl Iterator<Item = f64>) -> f64 {
    let (sum, n) = values.fold((0.0, 0usize), |(s, n), v| (s + v, n + 1));
    if n > 0 { sum / n as f64 } else { 0.0 }
}

/// Групує матчі за ключами; порядок груп - за першою появою, далі за кількістю ігор і вінрейтом.
fn matchup<K: std::hash::Hash + Eq>(matches: &[&Match], keys: impl Fn(&Match) -> Vec<K>) -> Vec<Named<K>> {
    let mut groups: IndexMap<K, Vec<&Match>> = IndexMap::new();
    for &m in matches {
        for k in keys(m) {
            groups.entry(k).or_default().push(m);
        }
    }
    let mut rows: Vec<Named<K>> = groups.into_iter().map(|(name, g)| Named { name, record: record(&g) }).collect();
    rows.sort_by(|a, b| b.record.games.cmp(&a.record.games).then(b.record.winrate.total_cmp(&a.record.winrate)));
    rows
}

/// Предмети, які топи беруть часто, а ти рідко, і навпаки.
fn item_gaps(group: &[&Match], stats: Option<&Value>, items: &Items) -> Option<ItemGaps> {
    let stats = stats?.as_array()?;
    if stats.is_empty() || group.len() < 3 {
        return None;
    }
    let mut top: IndexMap<i64, &Value> = IndexMap::new();
    for s in stats {
        let id = int(s, "item_id");
        if items.contains_key(&id) {
            top.insert(id, s);
        }
    }
    let total = top.values().map(|s| int(s, "matches")).max().unwrap_or(1).max(1) as f64;
    let mut rows = Vec::new();
    for (&id, &s) in &top {
        let games = int(s, "matches");
        let mine = group.iter().filter(|m| m.build.iter().any(|b| b.id == id)).count();
        rows.push(ItemRow {
            name: items[&id].name.clone(),
            tier: items[&id].tier,
            top: games as f64 / total,
            you: mine as f64 / group.len() as f64,
            winrate: if games > 0 { int(s, "wins") as f64 / games as f64 } else { 0.0 },
            buy: s["avg_buy_time_s"].as_f64(),
        });
    }
    // "популярність" рахується відносно найпопулярнішого предмета героя
    let mut missing: Vec<ItemRow> = rows.iter().filter(|r| r.top >= 0.3 && r.you < r.top / 2.0).cloned().collect();
    missing.sort_by(|a, b| (b.top - b.you).total_cmp(&(a.top - a.you)));
    missing.truncate(6);
    let mut extra: Vec<ItemRow> = rows.iter().filter(|r| r.you >= 0.5 && r.top < 0.15).cloned().collect();
    extra.sort_by(|a, b| b.you.total_cmp(&a.you));
    extra.truncate(6);
    Some(ItemGaps { missing, extra })
}

const COMPARED: [(&str, &str, bool); 8] = [
    ("net_worth_per_min", "Душі/хв", false),
    ("player_damage_per_min", "Урон/хв", false),
    ("boss_damage_per_min", "Урон по об'єктах/хв", false),
    ("deaths", "Смерті", true),
    ("kills_plus_assists", "Вбивства + асисти", false),
    ("last_hits", "Ласт-хіти", false),
    ("denies", "Денаї", false),
    ("accuracy", "Точність", false),
];

fn has(m: &Match, code: &str) -> bool {
    m.mistakes.iter().any(|x| x.code == code)
}

/// matches - від старих до нових; hour_of повертає місцеву годину (0..24) для unix-часу.
pub fn summary(
    matches: &[Match],
    bench: &Bench,
    top_item_stats: &HashMap<i64, Value>,
    items: &Items,
    hour_of: fn(i64) -> u32,
) -> Option<Summary> {
    if matches.is_empty() {
        return None;
    }
    let all: Vec<&Match> = matches.iter().collect();
    let n = all.len();
    let share = |count: usize, of: usize| if of > 0 { count as f64 / of as f64 } else { 0.0 };

    let totals = Totals {
        record: record(&all),
        kills: avg(all.iter().map(|m| m.kills as f64)),
        deaths: avg(all.iter().map(|m| m.deaths as f64)),
        assists: avg(all.iter().map(|m| m.assists as f64)),
        souls: avg(all.iter().map(|m| m.souls as f64)),
        duration: avg(all.iter().map(|m| m.duration as f64)),
        hours: all.iter().map(|m| m.duration).sum::<i64>() as f64 / 3600.0,
    };

    let mut by_hero: IndexMap<i64, Vec<&Match>> = IndexMap::new();
    for &m in &all {
        by_hero.entry(m.hero_id).or_default().push(m);
    }
    let mut heroes: Vec<HeroSummary> = by_hero
        .iter()
        .map(|(&hero_id, group)| {
            let top = bench.get(&hero_id).unwrap_or(&Value::Null);
            let mut compare = Vec::new();
            for (key, label, lower_better) in COMPARED {
                let values: Vec<f64> = group.iter().filter_map(|m| m.metrics.get(key)).collect();
                let reference = top[key]["percentile50"].as_f64().unwrap_or(0.0);
                if !values.is_empty() && reference != 0.0 {
                    let you = avg(values.into_iter());
                    let sign = if lower_better { -1.0 } else { 1.0 };
                    compare.push(Compare { key, label, you, top: reference, diff: (you / reference - 1.0) * sign });
                }
            }
            HeroSummary {
                hero_id,
                hero: group[0].hero.clone(),
                record: record(group),
                souls: avg(group.iter().map(|m| m.souls as f64)),
                deaths: avg(group.iter().map(|m| m.deaths as f64)),
                compare,
                items: item_gaps(group, top_item_stats.get(&hero_id), items),
            }
        })
        .collect();
    heroes.sort_by_key(|h| std::cmp::Reverse(h.record.games));

    let names = |m: &Match, pick: &dyn Fn(&Row) -> bool| -> Vec<String> {
        m.board.iter().filter(|r| pick(r)).map(|r| r.hero.clone()).collect()
    };
    let enemies = matchup(&all, |m| names(m, &|r| !r.ally));
    let lane_enemies = matchup(&all, |m| {
        let lane = m.board.iter().find(|r| r.me).map(|r| r.lane);
        names(m, &|r| !r.ally && Some(r.lane) == lane)
    });
    let allies = matchup(&all, |m| names(m, &|r| r.ally && !r.me));
    let mut mates: Vec<Named<i64>> = matchup(&all, |m| m.board.iter().filter(|r| r.ally && !r.me).map(|r| r.account_id).collect());
    mates.retain(|r| r.record.games >= 3);
    mates.truncate(30);

    let recent = &all[n.saturating_sub(20)..];
    let last5 = &all[n.saturating_sub(5)..];
    let mut recurring = Vec::new();
    for (code, title, advice) in MISTAKES {
        let (with, without): (Vec<&Match>, Vec<&Match>) = all.iter().copied().partition(|m| has(m, code));
        if with.is_empty() {
            continue;
        }
        recurring.push(Recurring {
            code,
            title,
            advice,
            count: with.len(),
            share: share(with.len(), n),
            recent: share(recent.iter().filter(|m| has(m, code)).count(), recent.len()),
            wr_with: record(&with).winrate,
            wr_without: (!without.is_empty()).then(|| record(&without).winrate),
            last5: last5.iter().filter(|m| has(m, code)).count(),
        });
    }
    recurring.sort_by(|a, b| b.share.total_cmp(&a.share));

    let mut hours = matchup(&all, |m| vec![format!("{:02}", hour_of(m.start) / 4 * 4)]);
    hours.sort_by(|a, b| a.name.cmp(&b.name));
    for r in &mut hours {
        let from: u32 = r.name.parse().unwrap_or(0);
        r.name = format!("{:02}:00 – {:02}:00", from, from + 4);
    }

    let mut streak_groups: [Vec<&Match>; 3] = Default::default();
    let mut losses = 0;
    let mut prev: Option<&Match> = None;
    for &m in &all {
        // серія рахується лише в межах однієї ігрової сесії (пауза до 2 годин)
        match prev {
            Some(p) if m.start - p.start - p.duration < 7200 => streak_groups[usize::min(losses, 2)].push(m),
            _ => losses = 0,
        }
        losses = if m.won { 0 } else { losses + 1 };
        prev = Some(m);
    }
    let streaks = ["Після перемоги", "Після однієї поразки", "Після 2+ поразок поспіль"]
        .iter()
        .zip(&streak_groups)
        .filter(|(_, g)| !g.is_empty())
        .map(|(name, g)| Named { name: name.to_string(), record: record(g) })
        .collect();

    let lengths = [("до 25 хв", 0, 1500), ("25–35 хв", 1500, 2100), ("понад 35 хв", 2100, i64::MAX)]
        .iter()
        .map(|&(name, lo, hi)| {
            let group: Vec<&Match> = all.iter().copied().filter(|m| m.duration >= lo && m.duration < hi).collect();
            Named { name: name.to_string(), record: record(&group) }
        })
        .collect();

    let window = (n / 3).clamp(1, 10);
    let trend = (window - 1..n)
        .map(|i| {
            let chunk = &all[i + 1 - window..=i];
            Trend {
                i: i + 1,
                winrate: record(chunk).winrate,
                souls_min: avg(chunk.iter().map(|m| m.metrics.net_worth_per_min)),
                deaths: avg(chunk.iter().map(|m| m.deaths as f64)),
            }
        })
        .collect();

    let mut death_minutes = [0usize; 12];
    for m in &all {
        for &t in &m.death_times {
            death_minutes[((t / 300).max(0) as usize).min(11)] += 1;
        }
    }

    let goals = recurring.iter().take(3).cloned().collect();
    Some(Summary {
        people: people(&all),
        totals,
        heroes,
        enemies,
        lane_enemies,
        allies,
        mates,
        recurring,
        goals,
        hours,
        streaks,
        lengths,
        trend,
        window,
        death_minutes: death_minutes.iter().map(|&c| c as f64 / n as f64).collect(),
    })
}
