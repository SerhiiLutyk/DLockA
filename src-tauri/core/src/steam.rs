//! Адреси записів матчів, які гра залишає у кеші веб-запитів Steam.
//! Лише читання файлів кешу: ні пам'яті гри, ні сеансу Steam програма не торкається.

use serde::{Deserialize, Serialize};
use std::io::Read;
use std::path::Path;
use std::time::SystemTime;

/// Те, без чого сервер не зможе завантажити запис матчу.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
pub struct Salt {
    pub match_id: i64,
    pub cluster_id: u32,
    pub metadata_salt: u32,
}

/// Що вже знайдено в кеші й передано; зберігається між запусками.
#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
pub struct State {
    pub scanned: u64,
    pub found: Vec<Salt>,
    pub sent: Vec<i64>,
}

impl State {
    /// Додає знайдене без повторів і тримає лише 100 найновіших матчів.
    pub fn add(&mut self, found: Vec<Salt>) {
        self.found.extend(found);
        self.found.sort_by(|a, b| b.match_id.cmp(&a.match_id));
        self.found.dedup_by_key(|s| s.match_id);
        self.found.truncate(100);
        self.sent.retain(|id| self.found.iter().any(|s| s.match_id == *id));
    }

    pub fn pending(&self) -> Vec<Salt> {
        self.found.iter().filter(|s| !self.sent.contains(&s.match_id)).copied().collect()
    }
}

/// Шукає `replay404.valve.net/1422450/<матч>_<ключ>.meta.bz2`.
/// У кеші Steam між хостом і шляхом стоїть нульовий байт.
pub fn parse(head: &[u8]) -> Option<Salt> {
    const DOMAIN: &[u8] = b".valve.net";
    head.windows(DOMAIN.len()).enumerate().filter(|(_, w)| *w == DOMAIN).find_map(|(at, _)| {
        let host = head[..at].rsplit(|b| !b.is_ascii_alphanumeric()).next()?;
        let cluster_id = std::str::from_utf8(host.strip_prefix(&b"replay"[..])?).ok()?.parse().ok()?;
        let rest = &head[at + DOMAIN.len()..];
        let rest = rest.strip_prefix(&b"\0"[..]).unwrap_or(rest).strip_prefix(&b"/1422450/"[..])?;
        let end = rest.windows(9).position(|w| w == b".meta.bz2")?;
        let (match_id, salt) = std::str::from_utf8(&rest[..end]).ok()?.split_once('_')?;
        Some(Salt { match_id: match_id.parse().ok()?, cluster_id, metadata_salt: salt.parse().ok()? })
    })
}

/// Обходить кеш і читає лише початок файлів, змінених після `since`.
pub fn scan(dir: &Path, since: SystemTime) -> Vec<Salt> {
    let mut found = Vec::new();
    let Ok(entries) = std::fs::read_dir(dir) else { return found };
    for entry in entries.flatten() {
        let Ok(kind) = entry.file_type() else { continue };
        if kind.is_dir() {
            found.extend(scan(&entry.path(), since));
            continue;
        }
        if !entry.metadata().and_then(|m| m.modified()).is_ok_and(|t| t > since) {
            continue;
        }
        let mut head = Vec::new();
        if std::fs::File::open(entry.path()).and_then(|f| f.take(512).read_to_end(&mut head)).is_ok() {
            found.extend(parse(&head));
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    const SALT: Salt = Salt { match_id: 156094185, cluster_id: 442, metadata_salt: 87596928 };

    #[test]
    fn reads_cache_header() {
        let header = b"\x02\0\0\0\xc3S$k\x01\0\0\0replay442.valve.net\0/1422450/156094185_87596928.meta.bz2\0\x05\0\0\0User-";
        assert_eq!(parse(header), Some(SALT));
        assert_eq!(parse(b"\0http://replay442.valve.net/1422450/156094185_87596928.meta.bz2\0"), Some(SALT));
    }

    #[test]
    fn ignores_other_links() {
        // повний запис матчу, інша гра, інший сервер
        assert_eq!(parse(b"replay442.valve.net\0/1422450/156094185_87596928.dem.bz2\0"), None);
        assert_eq!(parse(b"replay442.valve.net\0/730/156094185_87596928.meta.bz2\0"), None);
        assert_eq!(parse(b"cdn.valve.net\0/1422450/156094185_87596928.meta.bz2\0"), None);
        assert_eq!(parse(b".valve.net"), None);
    }

    #[test]
    fn scans_folders_and_remembers_sent() {
        let dir = std::env::temp_dir().join(format!("coach-steam-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("a1")).unwrap();
        std::fs::write(dir.join("a1").join("x"), b"replay442.valve.net\0/1422450/156094185_87596928.meta.bz2\0").unwrap();
        let found = scan(&dir, SystemTime::UNIX_EPOCH);
        let later = scan(&dir, SystemTime::now() + std::time::Duration::from_secs(60));
        std::fs::remove_dir_all(&dir).unwrap();
        assert_eq!(found, vec![SALT]);
        assert!(later.is_empty());

        let mut state = State::default();
        state.add(found.clone());
        assert_eq!(state.pending(), found);
        state.sent.push(SALT.match_id);
        state.add(found);
        assert!(state.pending().is_empty());
        assert_eq!(state.found.len(), 1);
    }
}
