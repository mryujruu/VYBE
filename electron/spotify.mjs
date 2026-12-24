import { createServer } from 'node:http';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const redirectUri = 'http://127.0.0.1:8888/callback';
export function makePkce() {
  const verifier=randomBytes(48).toString('base64url');
  return {verifier,challenge:createHash('sha256').update(verifier).digest('base64url'),state:randomBytes(32).toString('base64url')};
}
export function sameState(a,b) {
  if(typeof a!=='string'||typeof b!=='string')return false;
  const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);
}
export function authorizeUrl(clientId,pkce) {
  const q=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirectUri,state:pkce.state,code_challenge_method:'S256',code_challenge:pkce.challenge,show_dialog:'false',scope:'user-read-private user-library-read user-read-playback-state user-modify-playback-state'});
  return 'https://accounts.spotify.com/authorize?'+q;
}
export function createSpotify({dataDir,safeStorage,openExternal,isOnline}) {
  const file=path.join(dataDir,'spotify-session.bin');
  let session=null, pending=false, refreshing=null, cancelPending=null;
  const online=()=>{if(!isOnline())throw Error('Switch to online mode in Settings first')};
  async function load(){
    if(session)return session;
    try {if(safeStorage.isEncryptionAvailable())session=JSON.parse(safeStorage.decryptString(await fs.readFile(file)))} catch {}
    return session;
  }
  async function save(s) {
    session=s;
    if(safeStorage.isEncryptionAvailable()) {
      await fs.mkdir(dataDir,{recursive:true});
      await fs.writeFile(file,safeStorage.encryptString(JSON.stringify(s)),{mode:0o600});
    }
  }
  async function token(params) {
    online();
    const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(20000),redirect:'error'});
    const data=await r.json();if(!r.ok)throw Error(data.error_description||'Spotify authorization failed');return data;
  }
  async function access(){
    online();const s=await load();if(!s?.refresh_token)throw Error('Connect your Spotify account first');
    if(s.expires>Date.now()+60000)return s.access_token;
    if(!refreshing)refreshing=(async()=>{
      const t=await token({grant_type:'refresh_token',refresh_token:s.refresh_token,client_id:s.clientId});
      await save({...s,...t,expires:Date.now()+t.expires_in*1000});return t.access_token;
    })().finally(()=>{refreshing=null});
    return refreshing;
  }
  async function api(endpoint,method='GET',body) {
    const bearer=await access();online();
    const r=await fetch('https://api.spotify.com/v1'+endpoint,{method,headers:{Authorization:'Bearer '+bearer,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000),redirect:'error'});
    if(r.status===204)return {};
    const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error?.message||('Spotify returned '+r.status));return data;
  }
  async function connect(clientId) {
    online();if(pending)throw Error('A Spotify sign-in is already open');
    if(typeof clientId!=='string'||!/^[a-f0-9]{32}$/i.test(clientId))throw Error('Enter a valid Spotify application Client ID');
    pending=true;const pkce=makePkce();let server,timer;
    try {
      const code=await new Promise((resolve,reject)=>{
        cancelPending=()=>reject(Error('Spotify sign-in cancelled'));
        server=createServer((req,res)=>{
          const u=new URL(req.url,redirectUri);
          if(req.method!=='GET'||u.pathname!=='/callback'){res.writeHead(404).end();return}
          if(!sameState(u.searchParams.get('state'),pkce.state)){res.writeHead(400).end('Invalid state');return}
          res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'"}).end('<!doctype html><html lang="en"><meta charset="utf-8"><title>Return to VYBE</title><style>body{font:16px system-ui;background:#171b19;color:#e7eee9;max-width:480px;margin:15vh auto;padding:24px}p{color:#acb9b1;line-height:1.5}</style><h1>Return to VYBE</h1><p>Spotify has returned to VYBE. You can close this tab and continue in the desktop app.</p></html>');
          if(u.searchParams.get('error'))reject(Error('Spotify authorization was denied'));
          else if(u.searchParams.get('code'))resolve(u.searchParams.get('code'));
          else reject(Error('Missing authorization code'));
        });
        server.on('error',reject);
        server.listen(8888,'127.0.0.1',()=>{
          openExternal(authorizeUrl(clientId,pkce)).catch(reject);
        });
        timer=setTimeout(()=>reject(Error('Spotify sign-in timed out')),180000);
      });
      const t=await token({grant_type:'authorization_code',code,redirect_uri:redirectUri,client_id:clientId,code_verifier:pkce.verifier});
      await save({...t,clientId,expires:Date.now()+t.expires_in*1000});
      const profile=await api('/me');
      await save({...session,profile:{id:profile.id,name:profile.display_name||profile.id}});
      return session.profile;
    } finally {clearTimeout(timer);server?.close();pending=false;cancelPending=null}
  }
  return {
    connect,
    cancel(){cancelPending?.();return true},
    async status(){const s=await load();return {connected:!!s?.refresh_token,profile:s?.profile||null}},
    async disconnect(){session=null;await fs.rm(file,{force:true});return true},
    async saved(){const d=await api('/me/tracks?limit=50');return (d.items||[]).map(x=>x.track).filter(Boolean).map(t=>({id:t.id,uri:t.uri,title:t.name,artist:(t.artists||[]).map(a=>a.name).join(', '),url:t.external_urls?.spotify})).filter(t=>t.id)},
    async devices(){const d=await api('/me/player/devices');return d.devices||[]},
    async play(uri,device){if(!/^spotify:track:[a-zA-Z0-9]{22}$/.test(uri)||typeof device!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(device))throw Error('Invalid track or device');await api('/me/player/play?device_id='+encodeURIComponent(device),'PUT',{uris:[uri]});return true}
  };
}
