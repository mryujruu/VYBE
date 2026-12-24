import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream, promises as fs } from 'node:fs';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
export const repository='mryujruu/VYBE';
const api='https://api.github.com/repos/'+repository;
export function compareVersions(a,b) {
  const parse=v=>{const m=/^v?(\d+)\.(\d+)\.(\d+)$/.exec(v);if(!m)throw Error('Unsupported release version');return m.slice(1).map(Number)};
  const x=parse(a),y=parse(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;return 0;
}
export function checksumFor(text,name) {
  for(const line of text.split(/\r?\n/)){const m=/^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line.trim());if(m&&m[2]===name)return m[1].toLowerCase()}
  throw Error('Installer checksum is missing');
}
function headers(token,binary=false) {
  return {'Accept':binary?'application/octet-stream':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(token?{Authorization:'Bearer '+token}:{})};
}
async function asset(id,token,timeout) {
  if(!Number.isSafeInteger(id)||id<=0)throw Error('Invalid release asset');
  const r=await fetch(api+'/releases/assets/'+id,{headers:headers(token,true),signal:AbortSignal.timeout(timeout)});
  if(!r.ok)throw Error('GitHub asset request failed ('+r.status+')');return r;
}
export async function checkRelease(current,token='') {
  const r=await fetch(api+'/releases/latest',{headers:headers(token),signal:AbortSignal.timeout(20000)});
  if(r.status===404)throw Error('No accessible release. For this private repository, provide a GitHub token with Contents read access.');
  if(!r.ok)throw Error('GitHub release check failed ('+r.status+')');
  const release=await r.json(),version=String(release.tag_name||'').replace(/^v/,'');
  const newer=compareVersions(version,current)>0;
  const installer=(release.assets||[]).find(a=>a.name==='VYBE Setup '+version+'.exe');
  const sums=(release.assets||[]).find(a=>a.name==='SHA256SUMS.txt');
  return {version,newer,url:release.html_url,ready:!!installer&&!!sums,installer:installer?{id:installer.id,name:installer.name,size:installer.size}:null,sums:sums?.id||null};
}
export async function fileHash(file) {
  const {createReadStream}=await import('node:fs');const h=createHash('sha256');
  for await(const chunk of createReadStream(file))h.update(chunk);return h.digest('hex');
}
export async function downloadInstaller(release,token,dir) {
  if(!release.newer||!release.ready||!/^\d+\.\d+\.\d+$/.test(release.version)||release.installer?.name!=='VYBE Setup '+release.version+'.exe')throw Error('Release assets are not ready');
  if(release.installer.size>600*1024*1024)throw Error('Installer is too large');
  const sums=await asset(release.sums,token,20000);
  const text=await sums.text();if(text.length>16384)throw Error('Invalid checksum manifest');
  const expected=checksumFor(text,release.installer.name);
  await fs.mkdir(dir,{recursive:true});
  const dest=path.join(dir,release.installer.name),temp=dest+'.'+randomUUID()+'.part';
  const h=createHash('sha256');let size=0;
  try {
    const response=await asset(release.installer.id,token,300000);
    const meter=new Transform({transform(chunk,_enc,cb){size+=chunk.length;if(size>600*1024*1024)return cb(Error('Installer is too large'));h.update(chunk);cb(null,chunk)}});
    await pipeline(Readable.fromWeb(response.body),meter,createWriteStream(temp,{flags:'wx'}));
    if(h.digest('hex')!==expected||size!==release.installer.size)throw Error('Installer checksum or size mismatch');
    await fs.rename(temp,dest);return {path:dest,sha256:expected,version:release.version};
  } catch(e){await fs.rm(temp,{force:true});throw e}
}
