import { promises as fs } from 'node:fs';
import path from 'node:path';
export function validTheme(t) {
  return !!t&&typeof t.name==='string'&&t.name.length>0&&t.name.length<=100&&
    ['bg','panel','sidebar','card','accent','text','muted','border'].every(k=>typeof t[k]==='string'&&/^#[a-f0-9]{6}$/i.test(t[k]))&&
    ['radius','blur','spacing'].every(k=>typeof t[k]==='number'&&Number.isFinite(t[k])&&t[k]>=0&&t[k]<=48);
}
export function parseThemePackage(raw) {
  const p=JSON.parse(raw);
  if(p.format!=='vybe-theme'||p.version!==1||!validTheme(p.theme))throw Error('Invalid VYBE theme package');
  return p.theme;
}
export async function downloadTheme(url) {
  const u=new URL(url);
  if(u.protocol!=='https:'||!['raw.githubusercontent.com','gist.githubusercontent.com'].includes(u.hostname)||u.port||u.username||u.password)throw Error('Use an HTTPS raw GitHub or Gist URL');
  const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Theme download failed ('+r.status+')');
  let raw='';for await(const chunk of r.body){raw+=Buffer.from(chunk).toString('utf8');if(raw.length>65536)throw Error('Theme package is too large')}
  return parseThemePackage(raw);
}
export async function sidecarLyrics(file) {
  const sidecar=path.join(path.dirname(file),path.basename(file,path.extname(file))+'.lrc');
  try {const stat=await fs.stat(sidecar);if(stat.size>200000)return '';return await fs.readFile(sidecar,'utf8')} catch{return ''}
}
export async function lookupLyrics(track) {
  if(!track.title||!track.artist)return '';
  const q=new URLSearchParams({track_name:track.title,artist_name:track.artist});
  if(track.album)q.set('album_name',track.album);
  if(track.duration>0)q.set('duration',String(Math.round(track.duration)));
  const r=await fetch('https://lrclib.net/api/get?'+q,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{'Lrclib-Client':'VYBE/0.1.0'}});
  if(r.status===404)return '';
  if(!r.ok)throw Error('Lyrics lookup failed ('+r.status+')');
  const d=await r.json();return String(d.syncedLyrics||d.plainLyrics||'').slice(0,200000);
}
export function saveTrackEdit(db,id,values) {
  const old=db.prepare('SELECT data FROM track_edits WHERE trackId=?').get(Number(id));
  const data={...(old?JSON.parse(old.data):{}),...values};
  db.prepare('INSERT INTO track_edits VALUES(?,?) ON CONFLICT(trackId) DO UPDATE SET data=excluded.data').run(Number(id),JSON.stringify(data));
}
