import { useEffect, useState } from 'react';
import { Download, Package, Plug, RefreshCw } from 'lucide-react';
import { themes, validTheme } from './themes';
import type { Preferences, Store, Theme, Track } from './types';
type Common={prefs:Preferences;update:(p:Partial<Preferences>)=>void;notify:(s:string)=>void};
async function request<T>(op:string,arg?:unknown):Promise<T>{return window.vybe.call<T>(op,arg)}
const message=(e:unknown)=>e instanceof Error?e.message:String(e);
export function NetworkMode({prefs,update}:Pick<Common,'prefs'|'update'>) {
  return <div className="setting-panel"><h3>Connection mode</h3><p>Offline mode keeps network features disabled. Online mode enables Spotify and optional lyrics and theme downloads.</p>
    <div className="setting-row">{(['offline','online'] as const).map(m=><button key={m} className={prefs.networkMode===m?'primary':'secondary'} onClick={()=>update({networkMode:m})}>{m==='offline'?'Offline':'Online'}</button>)}</div></div>
}
type Status={connected:boolean;profile:{name:string;id:string}|null};
type Saved={id:string;uri:string;title:string;artist:string;url?:string};
type Device={id:string|null;name:string;is_active:boolean;is_restricted:boolean};
export function SpotifyView({prefs,update,notify}:Common) {
  const [status,setStatus]=useState<Status>({connected:false,profile:null}),[busy,setBusy]=useState(false);
  const [saved,setSaved]=useState<Saved[]>([]),[devices,setDevices]=useState<Device[]>([]),[device,setDevice]=useState('');
  useEffect(()=>{void request<Status>('spotifyStatus').then(setStatus).catch(e=>notify(message(e)))},[notify]);
  async function run(fn:()=>Promise<void>){setBusy(true);try{await fn()}catch(e){notify(message(e))}finally{setBusy(false)}}
  const refresh=()=>run(async()=>{
    const [s,d]=await Promise.all([request<Saved[]>('spotifySaved'),request<Device[]>('spotifyDevices')]);
    setSaved(s);setDevices(d);setDevice(d.find(x=>x.is_active&&!x.is_restricted)?.id||d.find(x=>!x.is_restricted)?.id||'');
  });
  return <div className="content-view"><div className="view-heading"><div className="overline">CONNECTED MUSIC</div><h1>Spotify</h1><p>Connect your account to view saved tracks and control a Spotify device.</p></div>
    <NetworkMode prefs={prefs} update={update}/>
    <section className="setting-panel"><h3>Account connection</h3><p>Register a Spotify developer app and set its redirect URI to <code>http://127.0.0.1:8888/callback</code>. Enter its public Client ID below.</p>
      <label className="setting-field">Spotify Client ID<input value={prefs.spotifyClientId} onChange={e=>update({spotifyClientId:e.target.value.trim()})} placeholder="32-character Client ID"/></label>
      <div className="setting-row">{status.connected?<><strong>Connected as {status.profile?.name||'Spotify user'}</strong><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await request('spotifyDisconnect');setStatus({connected:false,profile:null});setSaved([]);setDevices([]);notify('Spotify disconnected')})}>Disconnect</button></>:
        <button className="primary" disabled={busy||prefs.networkMode!=='online'||!prefs.spotifyClientId} onClick={()=>void run(async()=>{await request('setting',{key:'preferences',value:prefs});const profile=await request<Status['profile']>('spotifyConnect',{clientId:prefs.spotifyClientId});setStatus({connected:true,profile});notify('Spotify connected')})}><Plug size={16}/>{busy?'Waiting for sign-in…':'Connect Spotify'}</button>}</div>
      <p>Spotify controls playback on a supported active device. Availability depends on Spotify account and developer access requirements.</p>
    </section>
    {status.connected&&<section className="setting-panel"><h3>Saved tracks</h3><p>Load up to 50 saved tracks from Spotify.</p>
      <button className="secondary" disabled={busy||prefs.networkMode!=='online'} onClick={()=>void refresh()}><RefreshCw size={16}/> Load Spotify library</button>
      {!!devices.length&&<label className="setting-field">Playback device<select value={device} onChange={e=>setDevice(e.target.value)}><option value="">Select device</option>{devices.filter(d=>d.id&&!d.is_restricted).map(d=><option key={d.id} value={d.id!}>{d.name}</option>)}</select></label>}
      {saved.map(t=><div className="nav-edit" key={t.id}><span className="tool-spacer">{t.title} · {t.artist}</span><button className="secondary" disabled={!device||busy||prefs.networkMode!=='online'} onClick={()=>void run(async()=>{await request('spotifyPlay',{uri:t.uri,device});notify('Playback requested on Spotify device')})}>Play on device</button></div>)}
    </section>}
  </div>
}
export function InstallView({prefs,update,notify}:Common) {
  const [url,setUrl]=useState(''),[busy,setBusy]=useState(false);
  async function install(remote:boolean){setBusy(true);try{
    if(remote)await request('setting',{key:'preferences',value:prefs});
    const t=await request<Theme|null>('installTheme',remote?{url}:{});
    if(validTheme(t)){update({theme:t,presets:[...prefs.presets.filter(x=>x.name!==t.name),t]});notify('Theme installed and applied')}
    else if(t)notify('Invalid theme package');
  }catch(e){notify(message(e))}finally{setBusy(false)}}
  return <div className="content-view"><div className="view-heading"><div className="overline">EXTENSIONS</div><h1>Install</h1><p>Install validated VYBE theme packages from a file or a trusted URL.</p></div>
    <NetworkMode prefs={prefs} update={update}/>
    <section className="setting-panel"><h3><Package size={18}/> Theme packages</h3><p>Local .vybetheme files work offline. Online installation accepts raw GitHub and Gist URLs. Packages contain color settings only.</p>
      <button className="primary" disabled={busy} onClick={()=>void install(false)}><Download size={16}/> Install from file</button>
      <label className="setting-field">Theme URL<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://raw.githubusercontent.com/…"/></label>
      <button className="secondary" disabled={busy||prefs.networkMode!=='online'||!url.trim()} onClick={()=>void install(true)}>Install from URL</button>
    </section>
    <section className="setting-panel"><h3>Copyright</h3><p>© 2026 mryujruu. All rights reserved. Music, artwork and lyrics belong to their respective rights holders.</p><p>Export local audio only when you have permission. Spotify tracks cannot be downloaded through VYBE.</p></section>
  </div>
}
export function LyricsThemesView({prefs,update,notify,store,edit}:{store:Store;edit:(t:Track)=>void}&Common) {
  const [busy,setBusy]=useState(false),[filter,setFilter]=useState('');
  const allThemes=[...themes,...prefs.presets.filter(validTheme)];
  async function lookup(id?:number){setBusy(true);try{
    await request('setting',{key:'preferences',value:prefs});
    const r=await request<{found:number;checked:number}>('lyricsLookup',{id});
    notify(`Lyrics found for ${r.found} of ${r.checked} tracks`);
  }catch(e){notify(message(e))}finally{setBusy(false)}}
  return <div className="content-view"><div className="view-heading"><div className="overline">TRACK PERSONALIZATION</div><h1>Lyrics &amp; themes</h1><p>Set a palette for each song and manage its lyrics. The palette applies while that song plays.</p></div>
    <NetworkMode prefs={prefs} update={update}/>
    <section className="setting-panel"><h3>Find missing lyrics</h3><p>Online lookup sends track titles, artists, albums and durations to LRCLIB. Existing lyrics are preserved. Results may be unavailable or unsynchronized.</p>
      <button className="primary" disabled={busy||prefs.networkMode!=='online'} onClick={()=>void lookup()}>{busy?'Looking up lyrics…':'Find missing lyrics for library'}</button></section>
    <label className="setting-field">Filter songs<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Title or artist"/></label>
    {store.tracks.filter(t=>(t.title+' '+t.artist).toLowerCase().includes(filter.toLowerCase())).map(t=><div className="setting-panel" key={t.id}><strong>{t.title} · {t.artist||'Unknown artist'}</strong>
      <div className="setting-row"><select aria-label={'Theme for '+t.title} value={t.trackTheme?JSON.stringify(t.trackTheme):''} onChange={e=>{const theme=e.target.value?JSON.parse(e.target.value):null;void request('trackTheme',{id:t.id,theme}).catch(x=>notify(message(x)))}}>
        <option value="">Use workspace theme</option>{[...allThemes,...(validTheme(t.trackTheme)&&!allThemes.some(x=>JSON.stringify(x)===JSON.stringify(t.trackTheme))?[t.trackTheme]:[])].map((x,i)=><option key={i} value={JSON.stringify(x)}>{x.name}</option>)}
      </select><button className="secondary" onClick={()=>edit(t)}>{t.lyrics?'Edit lyrics':'Add lyrics'}</button>
        {!t.lyrics&&<button className="secondary" disabled={busy||prefs.networkMode!=='online'} onClick={()=>void lookup(t.id)}><RefreshCw size={15}/> Find lyrics</button>}</div>
    </div>)}
    {!store.tracks.length&&<p>Add a music folder to personalize songs.</p>}
  </div>
}
