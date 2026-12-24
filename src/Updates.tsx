import { useEffect, useState } from 'react';
import { NetworkMode } from './MusicTools';
import type { Preferences } from './types';
type Release={version:string;newer:boolean;ready:boolean;url:string};
export function Updates({notify,prefs,update}:{notify:(s:string)=>void;prefs:Preferences;update:(p:Partial<Preferences>)=>void}) {
  const [version,setVersion]=useState(''),[hasToken,setHasToken]=useState(false),[token,setToken]=useState('');
  const [release,setRelease]=useState<Release|null>(null),[busy,setBusy]=useState(false),[downloaded,setDownloaded]=useState(false);
  useEffect(()=>{void window.vybe.call<{hasToken:boolean;version:string}>('updateStatus').then(s=>{setVersion(s.version);setHasToken(s.hasToken)}).catch(e=>notify(String(e)))},[notify]);
  async function run(fn:()=>Promise<void>){setBusy(true);try{await fn()}catch(e){notify(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
  return <><NetworkMode prefs={prefs} update={update}/><div className="setting-panel"><h3>Application updates</h3><p>Installed version {version}. Update checks contact the VYBE GitHub repository. A token is optional for public releases.</p>
    <label className="setting-field">GitHub token (optional)
      <input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder={hasToken?'Token stored securely':'Fine-grained personal access token'}/></label>
    <div className="setting-row"><button className="secondary" disabled={busy||!token.trim()} onClick={()=>void run(async()=>{await window.vybe.call('updateToken',{token});setToken('');setHasToken(true);setRelease(null);setDownloaded(false);notify('Token stored securely')})}>Save token</button>
      {hasToken&&<button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await window.vybe.call('updateToken',{token:''});setHasToken(false);setRelease(null);setDownloaded(false)})}>Remove token</button>}</div>
    <div className="setting-row"><button className="primary" disabled={busy||prefs.networkMode!=='online'} onClick={()=>void run(async()=>{await window.vybe.call('setting',{key:'preferences',value:prefs});const r=await window.vybe.call<Release>('updateCheck');setRelease(r);setDownloaded(false);if(!r.newer)notify('VYBE is up to date')})}>Check for updates</button>
      {release?.newer&&release.ready&&!downloaded&&<button className="secondary" disabled={busy||prefs.networkMode!=='online'} onClick={()=>void run(async()=>{await window.vybe.call('updateDownload');setDownloaded(true);notify('Installer downloaded and checksum verified')})}>Download {release.version}</button>}
      {downloaded&&<button className="primary" disabled={busy} onClick={()=>void run(async()=>{await window.vybe.call('updateInstall');notify('Installer opened')})}>Open installer</button>}</div>
    {release?.newer&&!release.ready&&<p>The release build is still being prepared. Check again later.</p>}
    <p>Installers are unsigned. Checksums verify download integrity. Installation starts only when you choose Open installer.</p>
  </div></>
}
