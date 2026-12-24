import { promises as fs, watch } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseFile } from 'music-metadata';
import { sidecarLyrics } from './extras.mjs';

const extensions = new Set(['.mp3','.flac','.wav','.aac','.m4a','.ogg','.opus','.aif','.aiff']);
export const isAudio = p => extensions.has(path.extname(p).toLowerCase());
export function lyricText(common) {
  const lyrics = common.lyrics || [];
  return lyrics.map(x => typeof x === 'string' ? x : x.text || (x.syncText || []).map(l => `[${String(Math.floor(l.timestamp/60000)).padStart(2,'0')}:${((l.timestamp%60000)/1000).toFixed(2).padStart(5,'0')}]${l.text}`).join('\n')).filter(Boolean).join('\n');
}
export async function scanRoot(db, root, cacheDir, notify = ()=>{}) {
  await fs.mkdir(cacheDir, {recursive:true});
  const seen = new Set(); const errors = []; let count = 0, changed = 0;
  const existing = db.prepare('SELECT id,size,mtime FROM tracks WHERE path=?');
  const upsert = db.prepare(`INSERT INTO tracks(path,root,size,mtime,title,artist,album,albumArtist,genre,year,trackNo,discNo,composer,lyrics,artwork,duration,replayGain,added)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET root=excluded.root,size=excluded.size,mtime=excluded.mtime,title=excluded.title,artist=excluded.artist,album=excluded.album,albumArtist=excluded.albumArtist,genre=excluded.genre,year=excluded.year,trackNo=excluded.trackNo,discNo=excluded.discNo,composer=excluded.composer,lyrics=excluded.lyrics,artwork=excluded.artwork,duration=excluded.duration,replayGain=excluded.replayGain,missing=0`);
  let complete = true;
  async function walk(dir) {
    let entries;
    try { entries = await fs.readdir(dir,{withFileTypes:true}); } catch(e) { errors.push(`${dir}: ${e.message}`); complete=false; return; }
    for (const entry of entries) {
      const file = path.join(dir,entry.name);
      if (entry.isDirectory()) { await walk(file); continue; }
      if (!entry.isFile() || !isAudio(file)) continue;
      seen.add(file); count++;
      try {
        const stat = await fs.stat(file); const old = existing.get(file);
        if (old && old.size === stat.size && old.mtime === stat.mtimeMs) {
          db.prepare('UPDATE tracks SET missing=0 WHERE id=?').run(old.id);
          const row=db.prepare('SELECT lyrics FROM tracks WHERE id=?').get(old.id);
          if(!row.lyrics){const lyrics=await sidecarLyrics(file);if(lyrics)db.prepare('UPDATE tracks SET lyrics=? WHERE id=?').run(lyrics,old.id)}
        } else {
          let meta;
          try { meta = await parseFile(file, {duration:true, skipCovers:false}); }
          catch(e) { errors.push(`${entry.name}: ${e.message}`); continue; }
          const c = meta.common, picture = c.picture?.[0]; let art = '';
          if (picture?.data?.length) {
            const hash = createHash('sha256').update(picture.data).digest('hex');
            const ext = picture.format?.includes('png') ? '.png' : picture.format?.includes('webp') ? '.webp' : '.jpg';
            art = hash + ext;
            await fs.writeFile(path.join(cacheDir, art), picture.data, {flag:'w'});
          }
          const lyrics=lyricText(c)||await sidecarLyrics(file);
          upsert.run(file,root,stat.size,stat.mtimeMs,c.title || path.basename(file,path.extname(file)),c.artist || '',c.album || '',c.albumartist || '',(c.genre || []).join(', '),c.year || null,c.track?.no || null,c.disk?.no || null,(c.composer || []).join(', '),lyrics,art,meta.format.duration || 0,c.replaygain_track_gain?.dB ?? null,Date.now());
          changed++;
        }
      } catch(e) { errors.push(`${entry.name}: ${e.message}`); }
      notify({root,count,changed,errors:errors.length});
    }
  }
  await walk(root);
  if (complete) {
    const rows = db.prepare('SELECT id,path FROM tracks WHERE root=?').all(root);
    const mark = db.prepare('UPDATE tracks SET missing=1 WHERE id=?');
    for (const row of rows) if (!seen.has(row.path)) mark.run(row.id);
  }
  return {root,count,changed,errors,complete};
}

export function watchRoot(root, onChange) {
  let timer;
  try {
    const watcher = watch(root,{recursive:true},()=>{ clearTimeout(timer); timer=setTimeout(onChange,1800); });
    watcher.on('error',()=>{});
    return ()=>{clearTimeout(timer);watcher.close()};
  } catch { return ()=>{}; }
}
