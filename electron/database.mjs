import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export function openDatabase(file) {
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS tracks(id INTEGER PRIMARY KEY, path TEXT UNIQUE NOT NULL, root TEXT NOT NULL,
      size INTEGER NOT NULL, mtime REAL NOT NULL, title TEXT NOT NULL, artist TEXT NOT NULL DEFAULT '',
      album TEXT NOT NULL DEFAULT '', albumArtist TEXT NOT NULL DEFAULT '', genre TEXT NOT NULL DEFAULT '',
      year INTEGER, trackNo INTEGER, discNo INTEGER, composer TEXT NOT NULL DEFAULT '', lyrics TEXT NOT NULL DEFAULT '',
      artwork TEXT NOT NULL DEFAULT '', duration REAL NOT NULL DEFAULT 0, replayGain REAL, missing INTEGER NOT NULL DEFAULT 0,
      favorite INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL, mood TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS track_artist ON tracks(artist COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS track_album ON tracks(album COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS track_genre ON tracks(genre COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS roots(path TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS track_edits(trackId INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS playlists(id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#a995ff', created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS playlist_tracks(playlistId INTEGER REFERENCES playlists(id) ON DELETE CASCADE, position INTEGER NOT NULL, trackId INTEGER REFERENCES tracks(id) ON DELETE CASCADE, PRIMARY KEY(playlistId, position));
    CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, trackId INTEGER REFERENCES tracks(id) ON DELETE CASCADE, played INTEGER NOT NULL, seconds REAL NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS history_time ON history(played DESC);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT OR IGNORE INTO migrations VALUES(1);`);
  return db;
}

export function getState(db) {
  const edits = new Map(db.prepare('SELECT * FROM track_edits').all().map(r=>[r.trackId,JSON.parse(r.data)]));
  const tracks = db.prepare('SELECT * FROM tracks ORDER BY added DESC, id DESC').all().map(t=>({...t,...edits.get(t.id)}));
  const playlists = db.prepare('SELECT * FROM playlists ORDER BY created DESC').all().map(p => ({...p, trackIds: db.prepare('SELECT trackId FROM playlist_tracks WHERE playlistId=? ORDER BY position').all(p.id).map(x=>x.trackId)}));
  const settings = Object.fromEntries(db.prepare('SELECT * FROM settings').all().flatMap(r => { try { return [[r.key, JSON.parse(r.value)]] } catch { return [] } }));
  return { tracks, playlists, roots: db.prepare('SELECT path FROM roots').all().map(r=>r.path), history: db.prepare('SELECT * FROM history ORDER BY played DESC LIMIT 10000').all(), settings };
}
export function saveSetting(db, key, value) {
  if (typeof key !== 'string' || key.length > 80) throw Error('Invalid setting');
  db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
}
export function savePlaylist(db, input) {
  const name = String(input.name || '').trim().slice(0, 160);
  if (!name) throw Error('Enter a playlist name');
  db.exec('BEGIN');
  try {
    let id = Number(input.id) || 0;
    if (id) db.prepare('UPDATE playlists SET name=?, description=?, color=? WHERE id=?').run(name, String(input.description || '').slice(0,1000), String(input.color || '#a995ff'), id);
    else id = Number(db.prepare('INSERT INTO playlists(name,description,color,created) VALUES(?,?,?,?)').run(name,String(input.description || '').slice(0,1000),String(input.color || '#a995ff'),Date.now()).lastInsertRowid);
    db.prepare('DELETE FROM playlist_tracks WHERE playlistId=?').run(id);
    const insert = db.prepare('INSERT INTO playlist_tracks SELECT ?,?,id FROM tracks WHERE id=?');
    (Array.isArray(input.trackIds) ? input.trackIds : []).slice(0,100000).forEach((trackId,i)=>insert.run(id,i,Number(trackId)));
    db.exec('COMMIT'); return id;
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
