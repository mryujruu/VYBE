import { useEffect, useState } from 'react';
import { ArrowUpRight, AudioLines, Check, ExternalLink, KeyRound, Monitor, RefreshCw } from 'lucide-react';
import { Modal } from './components';
import type { Preferences } from './types';
type Status={connected:boolean;profile:{name:string;id:string}|null};
type Saved={id:string;uri:string;title:string;artist:string};
type Device={id:string|null;name:string;is_active:boolean;is_restricted:boolean};
const call=<T,>(op:string,arg?:unknown)=>window.vybe.call<T>(op,arg);
export function SpotifyConnect({prefs,update,notify}:{prefs:Preferences;update:(p:Partial<Preferences>)=>void;notify:(s:string)=>void}) {
  const [status,setStatus]=useState<Status>({connected:false,profile:null});
  const [busy,setBusy]=useState(false),[setup,setSetup]=useState(false),[client,setClient]=useState(prefs.spotifyClientId),[signingIn,setSigningIn]=useState(false);
  const [saved,setSaved]=useState<Saved[]>([]),[devices,setDevices]=useState<Device[]>([]),[device,setDevice]=useState('');
  const online=prefs.networkMode==='online';
  useEffect(()=>{void call<Status>('spotifyStatus').then(setStatus).catch(e=>notify(String(e)))},[notify]);
  async function run(fn:()=>Promise<void>){setBusy(true);try{await fn()}catch(e){notify(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
  async function connect(id:string) {
    if(!/^[a-f0-9]{32}$/i.test(id)){notify('Enter a valid 32-character Spotify Client ID');return}
    if(!online){notify('Switch to Online first');return}
    update({spotifyClientId:id});
    await call('setting',{key:'preferences',value:{...prefs,spotifyClientId:id}});
    setSigningIn(true);
    try {const profile=await call<Status['profile']>('spotifyConnect',{clientId:id});
      setStatus({connected:true,profile});setSetup(false);notify('Spotify connected');
    } finally {setSigningIn(false)}
  }
  async function refresh(){
    const [s,d]=await Promise.all([call<Saved[]>('spotifySaved'),call<Device[]>('spotifyDevices')]);
    setSaved(s);setDevices(d);setDevice(d.find(x=>x.is_active&&!x.is_restricted)?.id||d.find(x=>x.id&&!x.is_restricted)?.id||'');
  }
  return <div className="content-view spotify-page">
    <div className="view-heading"><h1>Spotify</h1><p>Listen with your Spotify account and manage the connection.</p></div>
    <div className="connection-mode"><div><strong>Online access</strong><small>{online?'Network features are enabled':'Network features are paused'}</small></div>
      <div className="segmented">{(['offline','online'] as const).map(m=><button key={m} className={prefs.networkMode===m?'active':''} onClick={()=>update({networkMode:m})}>{m==='online'?'Online':'Offline'}</button>)}</div></div>
    <section className="spotify-account">
      <div className="spotify-account-head"><div className="spotify-symbol"><AudioLines size={25}/></div><div><h2>Spotify account</h2><p>{status.connected?'Connected as '+(status.profile?.name||'Spotify user'):'Choose how you want to continue.'}</p></div>
        <span className={'connection-status '+(status.connected?'connected':'')}><i/>{status.connected?'Connected':'Not connected'}</span></div>
      <div className="spotify-option"><div><strong><Monitor size={17}/> Spotify desktop</strong><p>Open the Spotify app with the account already signed in on this PC.</p></div>
        <button className="primary" disabled={!online} onClick={()=>void run(async()=>{await call('setting',{key:'preferences',value:prefs});await call('spotifyDesktop');notify('Opening Spotify desktop')})}>Continue to desktop app <ArrowUpRight size={16}/></button></div>
      <div className="spotify-option"><div><strong><KeyRound size={17}/> Connect to VYBE</strong><p>Give VYBE access to saved tracks and Spotify device controls. Spotify handles sign-in and 2FA in your browser.</p></div>
        {status.connected?<button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await call('spotifyDisconnect');setStatus({connected:false,profile:null});setSaved([]);setDevices([]);notify('Spotify disconnected')})}>Disconnect</button>:
          <button className="secondary" disabled={!online||busy} onClick={()=>{if(prefs.spotifyClientId)void run(()=>connect(prefs.spotifyClientId));else {setClient('');setSetup(true)}}}>{busy?'Waiting for Spotify…':'Continue with Spotify'}</button>}
      </div>
      {!online&&<p className="connection-hint">Switch to Online to continue.</p>}
      {signingIn&&<button className="secondary" onClick={()=>void call('spotifyCancel').catch(e=>notify(String(e)))}>Cancel sign-in</button>}
    </section>
    {!status.connected&&<details className="connection-details"><summary>Connection settings</summary><p>Connecting Spotify to VYBE requires a Spotify developer application. Your Spotify desktop login alone does not grant API access.</p>
      <button className="secondary" onClick={()=>{setClient(prefs.spotifyClientId);setSetup(true)}}>Configure Client ID</button></details>}
    {status.connected&&<section className="setting-panel"><div className="section-head"><h2>Saved tracks</h2><button className="secondary" disabled={!online||busy} onClick={()=>void run(refresh)}><RefreshCw size={15}/> Refresh</button></div>
      {!!devices.length&&<label className="setting-field">Playback device<select value={device} onChange={e=>setDevice(e.target.value)}><option value="">Select device</option>{devices.filter(d=>d.id&&!d.is_restricted).map(d=><option key={d.id} value={d.id!}>{d.name}</option>)}</select></label>}
      {saved.map(t=><div className="nav-edit" key={t.id}><span className="tool-spacer">{t.title} · {t.artist}</span><button className="secondary" disabled={!online||!device||busy} onClick={()=>void run(async()=>{await call('spotifyPlay',{uri:t.uri,device});notify('Playback requested')})}>Play on device</button></div>)}
    </section>}
    {setup&&<Modal title="Set up Spotify access" onClose={()=>!busy&&setSetup(false)}><p>Register a Spotify developer app once. Add this exact redirect URI in its settings.</p>
      <code className="redirect-code">http://127.0.0.1:8888/callback</code>
      <button className="secondary" disabled={busy||!online} onClick={()=>void run(async()=>{await call('spotifySetup')})}>Open Spotify Dashboard <ExternalLink size={15}/></button>
      <form onSubmit={e=>{e.preventDefault();void run(()=>connect(client.trim()))}}>
        <label className="setting-field">Public Client ID<input autoFocus value={client} onChange={e=>setClient(e.target.value)} placeholder="32-character Client ID"/></label>
        <p>No Client Secret is needed. Your browser can reuse its existing Spotify session.</p>
        <button className="primary" disabled={busy||!online||!/^[a-f0-9]{32}$/i.test(client.trim())}>{busy?'Waiting for Spotify…':<>Continue with Spotify <Check size={16}/></>}</button>
      </form>{signingIn&&<button className="secondary" onClick={()=>void call('spotifyCancel').catch(e=>notify(String(e)))}>Cancel sign-in</button>}</Modal>}
  </div>
}
