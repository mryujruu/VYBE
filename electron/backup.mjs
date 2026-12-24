import { getState, saveSetting } from './database.mjs';
export function exportBackup(db) {
  return {format:'vybe-backup',version:1,created:new Date().toISOString(), ...getState(db)};
}
export function restoreBackup(db, backup, sections = ['settings','playlists','history']) {
  if (!backup || backup.format !== 'vybe-backup' || backup.version !== 1 || !Array.isArray(backup.tracks) || !Array.isArray(backup.playlists)) throw Error('Invalid or unsupported VYBE backup');
  const allowed = new Set(['settings','playlists','history']);
  if (!Array.isArray(sections) || sections.some(x=>!allowed.has(x))) throw Error('Invalid restore selection');
  db.exec('BEGIN');
  try {
    const map = new Map(); const find = db.prepare('SELECT id FROM tracks WHERE path=?');
    for (const t of backup.tracks) { const found = typeof t.path === 'string' && find.get(t.path); if (found) map.set(t.id,found.id); }
    if (sections.includes('settings') && backup.settings && typeof backup.settings === 'object') for (const [k,v] of Object.entries(backup.settings)) saveSetting(db,k,v);
    if (sections.includes('playlists')) {
      const add = db.prepare('INSERT INTO playlists(name,description,color,created) VALUES(?,?,?,?)');
      const addTrack = db.prepare('INSERT INTO playlist_tracks VALUES(?,?,?)');
      for (const p of backup.playlists) {
        if (typeof p.name !== 'string' || !Array.isArray(p.trackIds)) continue;
        const id = Number(add.run(p.name.slice(0,160),String(p.description||''),String(p.color||'#a995ff'),Date.now()).lastInsertRowid);
        p.trackIds.forEach((old,i)=>{if(map.has(old)) addTrack.run(id,i,map.get(old))});
      }
    }
    if (sections.includes('history')) {
      const add = db.prepare('INSERT INTO history(trackId,played,seconds) VALUES(?,?,?)');
      for (const h of backup.history || []) if (map.has(h.trackId)) add.run(map.get(h.trackId),Number(h.played)||Date.now(),Number(h.seconds)||0);
    }
    db.exec('COMMIT');
  } catch(e) {db.exec('ROLLBACK');throw e;}
}
