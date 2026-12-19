//! Доступ до deadlock-api.com з кешем на диску та повне завантаження профілю.

pub mod analysis;
pub mod steam;

use analysis::{Bench, Hero, Heroes, Item, Items, Match};
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::io::{Read, Write};
use std::path::PathBuf;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const BASE: &str = "https://api.deadlock-api.com";
const STEAM64_OFFSET: i64 = 76_561_197_960_265_728;

/// Лише звичайні матчі (game_mode 1): unranked (1) і ranked (4).
fn usual(entry: &Value) -> bool {
    entry["game_mode"] == 1 && (entry["match_mode"] == 1 || entry["match_mode"] == 4)
}

/// Швидке посилання для друзів (s.team/p/xxxx-xxxx): це account id, записаний літерами замість hex.
fn from_invite(text: &str) -> Option<i64> {
    const LETTERS: &str = "bcdfghjkmnpqrtvw";
    let lower = text.to_lowercase();
    let (_, rest) = lower.split_once("s.team/p/").or_else(|| lower.split_once("steamcommunity.com/user/"))?;
    let hex = rest
        .split(['/', '?', '#'])
        .next()?
        .chars()
        .filter(|&c| c != '-')
        .map(|c| LETTERS.find(c).and_then(|i| std::char::from_digit(i as u32, 16)))
        .collect::<Option<String>>()?;
    u32::from_str_radix(&hex, 16).ok().filter(|&id| id > 0).map(i64::from)
}
const DAY: u64 = 86_400;
/// Рівень рангу, з яким порівнюємо.
const TOP_BADGE: u32 = 90;

pub struct ApiError {
    pub message: String,
    pub status: u16,
}

impl From<ApiError> for String {
    fn from(e: ApiError) -> String {
        e.message
    }
}

fn offline(_: impl std::fmt::Display) -> ApiError {
    ApiError { message: "Немає з'єднання з deadlock-api.com. Перевір інтернет і спробуй ще раз.".into(), status: 0 }
}

fn refused(status: u16) -> ApiError {
    let message = match status {
        429 => "Сервер deadlock-api.com просить зачекати: забагато запитів. Спробуй за кілька хвилин.".into(),
        500..=599 => format!("Сервер deadlock-api.com зараз не працює (помилка {status}). Спробуй пізніше."),
        _ => format!("Сервер deadlock-api.com відповів помилкою {status}"),
    };
    ApiError { message, status }
}

pub type Progress<'a> = &'a (dyn Fn(&str, usize, usize) + Send + Sync);

pub struct Loaded {
    /// Зведення для інтерфейсу.
    pub data: Value,
    /// Повні розбори матчів за match_id.
    pub matches: HashMap<i64, Value>,
}

pub struct Api {
    client: reqwest::Client,
    pub dir: PathBuf,
}

impl Api {
    pub fn new(dir: PathBuf) -> Api {
        let client = reqwest::Client::builder()
            .user_agent("deadlock-coach")
            .timeout(Duration::from_secs(60))
            .build()
            .expect("HTTP-клієнт");
        Api { client, dir }
    }

    async fn get(&self, path: &str, retries: u32) -> Result<Value, ApiError> {
        let mut attempt = 1;
        loop {
            let error = match self.client.get(format!("{BASE}{path}")).send().await {
                Ok(r) if r.status().is_success() => match r.bytes().await {
                    Ok(body) => return serde_json::from_slice(&body).map_err(offline),
                    Err(e) => offline(e),
                },
                Ok(r) => {
                    let status = r.status().as_u16();
                    let error = refused(status);
                    if status != 429 || attempt >= retries {
                        return Err(error);
                    }
                    let wait = r.headers().get("retry-after").and_then(|v| v.to_str().ok()?.parse::<u64>().ok());
                    tokio::time::sleep(Duration::from_secs(wait.unwrap_or(5).min(60))).await;
                    error
                }
                Err(e) => offline(e),
            };
            if attempt >= retries {
                return Err(error);
            }
            tokio::time::sleep(Duration::from_secs(2 * attempt as u64)).await;
            attempt += 1;
        }
    }

    /// Кеш необов'язковий: якщо диск не пишеться, працюємо без нього.
    fn store(&self, name: &str, value: &Value) {
        let file = self.dir.join(format!("{name}.json.gz"));
        let _ = (|| -> std::io::Result<()> {
            std::fs::create_dir_all(file.parent().unwrap_or(&self.dir))?;
            let mut gz = GzEncoder::new(Vec::new(), Compression::default());
            gz.write_all(value.to_string().as_bytes())?;
            let tmp = file.with_extension("tmp");
            std::fs::write(&tmp, gz.finish()?)?;
            std::fs::rename(&tmp, &file)
        })();
    }

    /// JSON з кешу; якщо сервер недоступний, віддає застарілу копію.
    /// max_age = Some(0) - потрібні саме свіжі дані: при невдачі буде помилка, а не стара копія.
    async fn cached(&self, name: &str, path: &str, max_age: Option<u64>) -> Result<Value, ApiError> {
        let file = self.dir.join(format!("{name}.json.gz"));
        let old: Option<Value> = std::fs::read(&file).ok().and_then(|raw| {
            let mut text = Vec::new();
            GzDecoder::new(raw.as_slice()).read_to_end(&mut text).ok()?;
            serde_json::from_slice(&text).ok()
        });
        if old.is_some() {
            let age = std::fs::metadata(&file).and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok());
            if max_age.map_or(true, |max| age.is_some_and(|a| a.as_secs() < max)) {
                return Ok(old.unwrap_or_default());
            }
        }
        match self.get(path, 4).await {
            Ok(value) => {
                self.store(name, &value);
                Ok(value)
            }
            Err(e) if max_age == Some(0) => Err(e),
            Err(e) => old.ok_or(e),
        }
    }

    /// SteamID64, account id, посилання на профіль або нік -> список кандидатів.
    pub async fn resolve_account(&self, text: &str) -> Result<Vec<i64>, ApiError> {
        let text = text.trim().trim_end_matches('/');
        let digits = |s: &str| s.chars().take_while(char::is_ascii_digit).collect::<String>();
        let is_number = !text.is_empty() && text.chars().all(|c| c.is_ascii_digit());

        let profile = text.split_once("profiles/").map(|(_, rest)| digits(rest));
        let long = profile.filter(|d| d.len() == 17).or_else(|| (is_number && text.len() == 17).then(|| text.to_string()));
        if let Some(Ok(id)) = long.map(|d| d.parse::<i64>()) {
            return Ok(vec![id - STEAM64_OFFSET]);
        }
        if let Some(id) = from_invite(text) {
            return Ok(vec![id]);
        }
        if is_number && text.len() <= 10 {
            return Ok(text.parse().into_iter().collect());
        }
        if let Some((_, rest)) = text.split_once("steamcommunity.com/id/") {
            let name = rest.split(['/', '?', '#']).next().unwrap_or("");
            let mut url = reqwest::Url::parse("https://steamcommunity.com/id/").map_err(offline)?;
            url.path_segments_mut().map_err(|_| offline("URL"))?.pop_if_empty().push(name);
            url.set_query(Some("xml=1"));
            let fail = |_: reqwest::Error| ApiError { message: "Steam не відповідає. Перевір інтернет або встав замість посилання свій код друга Steam.".into(), status: 0 };
            let xml = self.client.get(url).send().await.map_err(fail)?.text().await.map_err(fail)?;
            let found = xml.split_once("<steamID64>").map(|(_, r)| digits(r)).and_then(|d| d.parse::<i64>().ok());
            return match found {
                Some(id) => Ok(vec![id - STEAM64_OFFSET]),
                None if xml.contains("<error>") => Err(ApiError { message: "Такого профілю Steam не знайдено".into(), status: 404 }),
                None => Err(ApiError { message: "Steam зараз не віддає профіль. Встав замість посилання свій код друга Steam.".into(), status: 0 }),
            };
        }
        let mut url = reqwest::Url::parse(BASE).map_err(offline)?;
        url.set_path("/v1/players/steam-search");
        url.query_pairs_mut()
            .append_pair("search_query", text)
            .append_pair("limit", "8")
            .append_pair("min_matches_played_last_30d", "0");
        let path = format!("{}?{}", url.path(), url.query().unwrap_or(""));
        let found = self.get(&path, 3).await?;
        Ok(found.as_array().into_iter().flatten().filter_map(|p| p["account_id"].as_i64()).collect())
    }

    /// Передає на deadlock-api ключі матчів із кешу Steam, щоб вони з'явились у базі.
    /// Повертає номери матчів, відомих із кешу, від нових до старих.
    async fn share_steam_cache(&self, cache: PathBuf) -> Vec<i64> {
        let file = self.dir.join("steam.json");
        let mut state: steam::State = std::fs::read(&file).ok().and_then(|raw| serde_json::from_slice(&raw).ok()).unwrap_or_default();
        let started = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        // першого разу дивимось два тижні назад, далі лише те, що з'явилось після минулого огляду
        let since = if state.scanned > 0 { state.scanned.saturating_sub(60) } else { started.saturating_sub(14 * DAY) };
        let since = UNIX_EPOCH + Duration::from_secs(since);
        let found = tokio::task::spawn_blocking(move || steam::scan(&cache, since)).await.unwrap_or_default();
        state.add(found);
        let pending = state.pending();
        if !pending.is_empty() {
            let body: Vec<Value> = pending
                .iter()
                .map(|s| json!({"match_id": s.match_id, "cluster_id": s.cluster_id, "metadata_salt": s.metadata_salt, "username": "deadlock-coach"}))
                .collect();
            let reply = self
                .client
                .post(format!("{BASE}/v1/matches/salts"))
                .header("content-type", "application/json")
                .body(Value::Array(body).to_string())
                .send()
                .await;
            // не вдалося - спробуємо наступного разу
            if reply.is_ok_and(|r| r.status().is_success()) {
                state.sent.extend(pending.iter().map(|s| s.match_id));
            }
        }
        state.scanned = started;
        let _ = std::fs::create_dir_all(&self.dir);
        let _ = std::fs::write(&file, serde_json::to_vec(&state).unwrap_or_default());
        state.found.iter().map(|s| s.match_id).collect()
    }

    /// account_id -> нік. Без імен програма теж працює, тому помилки ігноруються.
    pub async fn names(&self, ids: &[i64]) -> HashMap<i64, String> {
        let mut out = HashMap::new();
        for chunk in ids.chunks(100) {
            let joined: Vec<String> = chunk.iter().map(i64::to_string).collect();
            let Ok(found) = self.get(&format!("/v1/players/steam?account_ids={}", joined.join(",")), 2).await else {
                break;
            };
            for p in found.as_array().into_iter().flatten() {
                if let (Some(id), Some(name)) = (p["account_id"].as_i64(), p["personaname"].as_str()) {
                    out.insert(id, name.to_string());
                }
            }
        }
        out
    }

    async fn heroes(&self) -> Result<Heroes, ApiError> {
        let raw = self.cached("assets/heroes", "/v1/assets/heroes", Some(DAY)).await?;
        Ok(raw
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|h| Some((h["id"].as_i64()?, Hero { name: h["name"].as_str()?.to_string() })))
            .collect())
    }

    async fn items(&self) -> Result<Items, ApiError> {
        let raw = self.cached("assets/items", "/v1/assets/items", Some(DAY)).await?;
        Ok(raw
            .as_array()
            .into_iter()
            .flatten()
            .filter(|i| i["type"] == "upgrade")
            .filter_map(|i| {
                let item = Item {
                    name: i["name"].as_str()?.to_string(),
                    tier: i["item_tier"].as_i64(),
                    cost: i["cost"].as_i64(),
                    slot: i["item_slot_type"].as_str().map(str::to_string),
                };
                Some((i["id"].as_i64()?, item))
            })
            .collect())
    }

    async fn bench(&self) -> Result<Bench, ApiError> {
        let path = format!("/v1/analytics/player-stats/metrics?bucket=hero&min_average_badge={TOP_BADGE}");
        let rows = self.cached(&format!("bench/metrics_{TOP_BADGE}"), &path, Some(DAY)).await?;
        Ok(rows
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|r| Some((r["bucket"].as_i64()?, r.clone())))
            .collect())
    }

    async fn match_meta(&self, match_id: i64) -> Option<Value> {
        // disable_steam: запити напряму зі Steam обмежені 2 на годину
        let path = format!("/v1/matches/{match_id}/metadata?disable_steam=true");
        for _ in 0..3 {
            match self.cached(&format!("matches/{match_id}"), &path, None).await {
                Ok(v) => return Some(v),
                Err(e) if e.status == 429 => tokio::time::sleep(Duration::from_secs(10)).await,
                Err(_) => return None,
            }
        }
        None
    }

    /// Матч, якого ще немає в історії: сервер бере його зі Steam за переданим ключем.
    /// Одна спроба, щоб не затримувати завантаження; не вийшло - наступного разу.
    async fn fresh_meta(&self, match_id: i64) -> Option<Value> {
        let name = format!("matches/{match_id}");
        let path = format!("/v1/matches/{match_id}/metadata");
        if self.dir.join(format!("{name}.json.gz")).exists() {
            return self.cached(&name, &path, None).await.ok();
        }
        let value = self.get(&path, 1).await.ok()?;
        self.store(&name, &value);
        Some(value)
    }

    /// limit = 0 означає весь доступний час; fresh - не брати історію з кешу.
    pub async fn load(
        &self,
        account_id: i64,
        limit: usize,
        fresh: bool,
        steam_cache: Option<PathBuf>,
        hour_of: fn(i64) -> u32,
        progress: Progress<'_>,
    ) -> Result<Loaded, String> {
        let from_steam = match steam_cache {
            Some(cache) => {
                progress("Шукаю нові матчі в кеші Steam…", 0, 0);
                self.share_steam_cache(cache).await
            }
            None => Vec::new(),
        };
        progress("Отримую історію матчів…", 0, 0);
        let heroes = self.heroes().await?;
        let items = self.items().await?;
        let history = self
            .cached(&format!("history/{account_id}"), &format!("/v1/players/{account_id}/match-history"), Some(if fresh { 0 } else { 600 }))
            .await?;
        let mut public: Vec<(i64, i64)> = history
            .as_array()
            .into_iter()
            .flatten()
            .filter(|h| usual(h))
            .filter_map(|h| Some((h["start_time"].as_i64()?, h["match_id"].as_i64()?)))
            .collect();
        if public.is_empty() {
            return Err("Для цього акаунта немає звичайних чи рангових матчів у базі deadlock-api. \
                        Перевір ID і чи відкрита історія матчів."
                .into());
        }
        public.sort_by(|a, b| b.0.cmp(&a.0));
        let available = public.len();
        if limit > 0 {
            public.truncate(limit);
        }
        let bench = self.bench().await?;

        let total = public.len();
        let mut results: Vec<Match> = Vec::new();
        let mut done = 0;
        progress("Завантажую матчі…", 0, total);
        for chunk in public.chunks(4) {
            let mut requests = Vec::new();
            for &(_, id) in chunk {
                requests.push(self.match_meta(id));
            }
            for meta in futures::future::join_all(requests).await {
                done += 1;
                if let Some(m) = meta.and_then(|m| analysis::analyze_match(&m, account_id, &heroes, &items, &bench)) {
                    results.push(m);
                }
            }
            progress("Завантажую матчі…", done, total);
        }
        // свіжі матчі, які вже є в кеші Steam, але ще не дійшли до історії на сервері
        let listed: HashSet<i64> = history.as_array().into_iter().flatten().filter_map(|h| h["match_id"].as_i64()).collect();
        let mut extra = 0;
        for &id in from_steam.iter().filter(|id| !listed.contains(*id)).take(10) {
            let meta = self.fresh_meta(id).await.filter(|m| usual(&m["match_info"]));
            if let Some(m) = meta.and_then(|m| analysis::analyze_match(&m, account_id, &heroes, &items, &bench)) {
                results.push(m);
                extra += 1;
            }
        }
        if results.is_empty() {
            return Err("Не вдалося отримати деталі жодного матчу. Спробуй пізніше.".into());
        }
        results.sort_by_key(|m| m.start);

        progress("Порівнюю з топ-гравцями…", 0, 0);
        let mut games: HashMap<i64, usize> = HashMap::new();
        for m in &results {
            *games.entry(m.hero_id).or_default() += 1;
        }
        let mut top_items = HashMap::new();
        for (hero_id, count) in games {
            if count >= 3 {
                let path = format!("/v1/analytics/item-stats?hero_ids={hero_id}&min_average_badge={TOP_BADGE}");
                if let Ok(v) = self.cached(&format!("bench/items_{hero_id}_{TOP_BADGE}"), &path, Some(DAY)).await {
                    top_items.insert(hero_id, v);
                }
            }
        }
        let summary = analysis::summary(&results, &bench, &top_items, &items, hour_of)
            .ok_or("Немає матчів для зведення")?;
        let mut data = serde_json::to_value(summary).map_err(|e| e.to_string())?;

        let mut ids = vec![account_id];
        ids.extend(data["mates"].as_array().into_iter().flatten().filter_map(|r| r["name"].as_i64()));
        ids.extend(data["people"].as_array().into_iter().flatten().filter_map(|r| r["account_id"].as_i64()));
        ids.sort_unstable();
        ids.dedup();
        let names = self.names(&ids).await;
        if let Some(people) = data["people"].as_array_mut() {
            for r in people {
                if let Some(id) = r["account_id"].as_i64() {
                    r["name"] = json!(names.get(&id));
                }
            }
        }
        if let Some(mates) = data["mates"].as_array_mut() {
            for r in mates {
                if let Some(id) = r["name"].as_i64() {
                    r["name"] = json!(names.get(&id).cloned().unwrap_or_else(|| id.to_string()));
                }
            }
        }
        let rank = self.get(&format!("/v1/players/{account_id}/rank"), 2).await.unwrap_or_default();

        data["profile"] = json!({"account_id": account_id, "name": names.get(&account_id), "badge": rank["badge"]});
        data["available"] = json!(available + extra);
        data["failed"] = json!(total + extra - results.len());
        // підсумок за весь час з історії: усі режими, деталі матчів для цього не потрібні
        let entries: &[Value] = history.as_array().map(Vec::as_slice).unwrap_or(&[]);
        let sum = |key: &str| entries.iter().filter_map(|h| h[key].as_i64()).sum::<i64>();
        data["career"] = json!({
            "games": entries.len(),
            "wins": entries.iter().filter(|h| h["match_result"].is_number() && h["match_result"] == h["player_team"]).count(),
            "other": entries.len() - available,
            "kills": sum("player_kills"),
            "assists": sum("player_assists"),
            "souls": sum("net_worth"),
            "last_hits": sum("last_hits"),
            "denies": sum("denies"),
        });
        data["matches"] = results
            .iter()
            .rev()
            .map(|m| {
                let me = m.board.iter().find(|r| r.me);
                json!({
                    "healing": me.map(|r| r.healing), "damage": me.map(|r| r.damage), "obj_damage": me.map(|r| r.obj_damage),
                    "match_id": m.match_id, "start": m.start, "duration": m.duration, "won": m.won,
                    "hero": m.hero, "kills": m.kills, "deaths": m.deaths, "assists": m.assists,
                    "souls": m.souls, "lane_diff": m.lane_diff, "death_spots": m.death_spots,
                    "mistakes": m.mistakes.iter().map(|x| x.title).collect::<Vec<_>>(),
                })
            })
            .collect();
        let matches = results
            .into_iter()
            .filter_map(|m| Some((m.match_id, serde_json::to_value(m).ok()?)))
            .collect();
        Ok(Loaded { data, matches })
    }
}

#[cfg(test)]
mod tests {
    use super::from_invite;

    #[test]
    fn decodes_invite_links() {
        assert_eq!(from_invite("https://s.team/p/hj-qp"), Some(22202));
        assert_eq!(from_invite("https://s.team/p/HJ-QP/ABCDEFGH"), Some(22202));
        assert_eq!(from_invite("https://steamcommunity.com/user/hj-qp/"), Some(22202));
        assert_eq!(from_invite("https://s.team/p/zz"), None);
        assert_eq!(from_invite("просто нік"), None);
    }
}
