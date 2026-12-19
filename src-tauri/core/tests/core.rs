use coach_core::analysis::{analyze_match, summary, Bench, Heroes, Items, Match};
use serde_json::Value;
use std::collections::HashMap;

fn utc_hour(t: i64) -> u32 {
    (t.rem_euclid(86_400) / 3600) as u32
}

/// Порівнює JSON, вважаючи 1 і 1.0 однаковими; зайві поля в actual дозволені.
fn same(path: &str, expected: &Value, actual: &Value) {
    match (expected, actual) {
        (Value::Number(a), Value::Number(b)) => {
            let (a, b) = (a.as_f64().unwrap(), b.as_f64().unwrap());
            assert!((a - b).abs() < 1e-6, "{path}: {a} != {b}");
        }
        (Value::Array(a), Value::Array(b)) => {
            assert_eq!(a.len(), b.len(), "{path}: довжина; очікувалось {expected}, отримано {actual}");
            for (i, (a, b)) in a.iter().zip(b).enumerate() {
                same(&format!("{path}[{i}]"), a, b);
            }
        }
        (Value::Object(a), Value::Object(b)) => {
            for (key, value) in a {
                same(&format!("{path}.{key}"), value, b.get(key).unwrap_or(&Value::Null));
            }
        }
        _ => assert_eq!(expected, actual, "{path}"),
    }
}

/// Rust-аналіз має давати те саме, що й перша версія програми, на вигаданих матчах.
#[test]
fn matches_reference_output() {
    let f: Value = serde_json::from_str(include_str!("../../tests/fixtures/sample.json")).unwrap();
    let heroes: Heroes = serde_json::from_value(f["heroes"].clone()).unwrap();
    let items: Items = serde_json::from_value(f["items"].clone()).unwrap();
    let bench: Bench = serde_json::from_value(f["bench"].clone()).unwrap();
    let top_items: HashMap<i64, Value> = serde_json::from_value(f["top_items"].clone()).unwrap();
    let account = f["account_id"].as_i64().unwrap();

    let mut results: Vec<Match> = f["metas"]
        .as_array()
        .unwrap()
        .iter()
        .filter_map(|m| analyze_match(m, account, &heroes, &items, &bench))
        .collect();
    results.sort_by_key(|m| m.start);

    same("matches", &f["expected_matches"], &serde_json::to_value(&results).unwrap());
    let got = summary(&results, &bench, &top_items, &items, utc_hour).unwrap();
    for p in &got.people {
        assert!(p.games >= 2);
        assert_eq!(p.games, p.with_games + p.vs_games);
        assert_eq!(p.games, p.met.len());
        assert!(p.with_wins <= p.with_games && p.vs_wins <= p.vs_games);
    }
    same("summary", &f["expected_summary"], &serde_json::to_value(got).unwrap());
}

/// Живий запит: повне завантаження для гравця з випадкового свіжого матчу.
#[tokio::test]
#[ignore = "потрібен інтернет"]
async fn loads_a_real_profile() {
    let recent: Value = reqwest::get("https://api.deadlock-api.com/v1/matches/recently-fetched")
        .await
        .unwrap()
        .text()
        .await
        .map(|t| serde_json::from_str(&t).unwrap())
        .unwrap();
    let account = recent
        .as_array()
        .unwrap()
        .iter()
        .find(|m| m["game_mode"] == 1)
        .and_then(|m| m["players"][0]["account_id"].as_i64())
        .expect("свіжий звичайний матч");
    let api = coach_core::Api::new(std::env::temp_dir().join("coach-test"));
    let loaded = api.load(account, 8, false, None, utc_hour, &|_, _, _| {}).await.expect("завантаження");
    assert!(loaded.data["totals"]["games"].as_u64().unwrap() > 0);
    assert!(!loaded.matches.is_empty());
}
