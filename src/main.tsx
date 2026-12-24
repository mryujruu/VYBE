import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Folder, FolderPlus, Heart, ListMusic, Music2, Pause, Play, Plus, SkipForward, X } from 'lucide-react';
import { Artwork, Brand, Modal } from './components';
import { Sidebar, Toolbar } from './Shell';
import { PlayerBar } from './PlayerBar';
import { HomeView, LibraryView, TrackList } from './LibraryView';
import { EqualizerView, SettingsView, VisualizerView } from './Studio';
import { NowPlaying } from './NowPlaying';
import { defaults, readPreferences, validTheme } from './themes';
import { InstallView, LyricsThemesView } from './MusicTools';
import { SpotifyConnect } from './SpotifyConnect';
import { emptyStore, type Preferences, type Store, type Track, type PlayerSnapshot } from './types';
import { usePlayer } from './usePlayer';
import './style.css';
import './desktop.css';

function Mini() {
  const [state,setState]=useState<Store>(emptyStore),[p,setP]=useState<PlayerSnapshot>({id:null,playing:false,time:0,duration:0,queue:[],volume:1});
  useEffect(()=>{void window.vybe.call<Store>('state').then(setState);const a=window.vybe.onPlayer(setP);const b=window.vybe.onChanged(()=>void window.vybe.call<Store>('state').then(setState));return()=>{a();b()}},[]);
  const t=state.tracks.find(t=>t.id===p.id);
  const theme=readPreferences(state.settings.preferences).theme;
  const miniStyle={'--bg':theme.bg,'--panel':theme.panel,'--card':theme.card,'--accent':theme.accent,'--text':theme.text,'--muted':theme.muted,'--border':theme.border} as React.CSSProperties;
  return <div className="mini-window" style={miniStyle}><div className="mini-drag"><Brand small/><strong>VYBE mini</strong><button className="icon-btn" onClick={()=>void window.vybe.call('window',{action:'close'})}><X size={16}/></button></div>
    <div className="mini-body"><Artwork track={t}/><span><strong>{t?.title||'Nothing playing'}</strong><small>{t?.artist||'Local workspace'}</small></span>
      <button className="icon-btn" onClick={()=>void window.vybe.call('action',{action:'toggle'})}>{p.playing?<Pause size={19}/>:<Play size={19}/>}</button><button className="icon-btn" onClick={()=>void window.vybe.call('action',{action:'next'})}><SkipForward size={19}/></button></div></div>
}
function App() {
  const [store,setStore]=useState<Store>(emptyStore),[prefs,setPrefs]=useState<Preferences>(defaults),[ready,setReady]=useState(false);
  const [page,setPage]=useState('Home'),[query,setQuery]=useState(''),[toast,setToast]=useState(''),[scan,setScan]=useState(''),[dialog,setDialog]=useState(''),[selected,setSelected]=useState<Track|null>(null);
  const [menu,setMenu]=useState<{t:Track;x:number;y:number}|null>(null),[playlistId,setPlaylistId]=useState<number|null>(null);
  const [formName,setFormName]=useState(''),[formValues,setFormValues]=useState<Record<string,string>>({});
  const search=useRef<HTMLInputElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const past=useRef<Preferences[]>([]),future=useRef<Preferences[]>([]),latest=useRef(prefs);latest.current=prefs;
  const notify=useCallback((s:string)=>{setToast(s);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(''),3500)},[]);
  const call=useCallback(async<T=unknown>(op:string,arg?:unknown):Promise<T|null>=>{try{return await window.vybe.call<T>(op,arg)}catch(e){notify(e instanceof Error?e.message:String(e));return null}},[notify]);
  const reload=useCallback(()=>{void call<Store>('state').then(s=>{if(s)setStore(s)})},[call]);
  useEffect(()=>{
    if(!window.vybe){notify('Launch VYBE with the desktop command to access your library.');return}
    void call<Store>('state').then(s=>{if(s){setStore(s);setPrefs(readPreferences(s.settings.preferences));setReady(true)}});
    const a=window.vybe.onChanged(reload),b=window.vybe.onScan(p=>setScan(p?`Scanning · ${p.count.toLocaleString()} files`:''));
    return()=>{a();b()};
  },[call,reload,notify]);
  const update=useCallback((v:Partial<Preferences>)=>{
    const old=latest.current;past.current.push(structuredClone(old));if(past.current.length>60)past.current.shift();future.current=[];
    const next={...old,...v};latest.current=next;setPrefs(next);
  },[]);
  const undo=()=>{const p=past.current.pop();if(p){future.current.push(latest.current);latest.current=p;setPrefs(p)}};
  const redo=()=>{const p=future.current.pop();if(p){past.current.push(latest.current);latest.current=p;setPrefs(p)}};
  useEffect(()=>{if(!ready)return;const t=setTimeout(()=>void call('setting',{key:'preferences',value:prefs}),350);return()=>clearTimeout(t)},[prefs,ready,call]);
  const player=usePlayer(store,prefs,notify,ready);
  const playerRef=useRef(player);playerRef.current=player;
  useEffect(()=>{
    if(!ready)return;
    const timer=setInterval(()=>{const p=playerRef.current;if(p.id!==null)void call('setting',{key:'playerState',value:{id:p.id,time:p.time,queue:p.queue}})},5000);
    return()=>clearInterval(timer);
  },[ready,call]);
  useEffect(()=>{if(ready)void call('publish',{id:player.id,playing:player.playing,time:player.time,duration:player.duration,queue:player.queue,volume:prefs.volume})},[ready,player.id,player.playing,player.time,player.duration,player.queue,prefs.volume,call]);
  const go=(p:string)=>{setPage(p);setQuery('');setPlaylistId(null);setMenu(null)};
  const addFolder=()=>{void call<unknown[]>('chooseFolder').then(r=>{if(Array.isArray(r)&&r.length)notify('Library scan finished'+(r.some(x=>(x as {errors:unknown[]}).errors.length)?' with errors':''))})};
  const favorite=(t:Track)=>void call('favorite',{id:t.id,value:!t.favorite});
  const openPlaylist=(id:number)=>{setPlaylistId(id);setPage('Playlist detail');setQuery('')};
  const newPlaylist=()=>{setFormName('');setDialog('playlist')};
  const edit=(t:Track,lyrics=false)=>{setSelected(t);setFormValues(lyrics?{lyrics:t.lyrics}:{title:t.title,artist:t.artist,album:t.album,albumArtist:t.albumArtist,genre:t.genre,composer:t.composer,mood:t.mood,copyright:t.copyright||''});setDialog(lyrics?'lyrics':'edit');setMenu(null)};
  const menuOpen=(t:Track,x:number,y:number)=>{setSelected(t);setMenu({t,x:Math.min(x,window.innerWidth-205),y:Math.min(y,window.innerHeight-240)})};
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      const typing=['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName);
      if((e.ctrlKey||e.metaKey)&&['k','f'].includes(e.key.toLowerCase())){e.preventDefault();search.current?.focus();return}
      if(typing||dialog)return;
      if(e.code==='Space'){e.preventDefault();playerRef.current.toggle()}
      if(e.ctrlKey&&e.key==='ArrowRight'){e.preventDefault();playerRef.current.next()}
      if(e.ctrlKey&&e.key==='ArrowLeft'){e.preventDefault();playerRef.current.prev()}
      if(e.ctrlKey&&e.key==='ArrowUp'){e.preventDefault();update({volume:Math.min(1,latest.current.volume+.05)})}
      if(e.ctrlKey&&e.key==='ArrowDown'){e.preventDefault();update({volume:Math.max(0,latest.current.volume-.05)})}
      if(e.ctrlKey&&e.key===','){e.preventDefault();go('Settings')}
      if(e.ctrlKey&&e.key.toLowerCase()==='p'){e.preventDefault();newPlaylist()}
      if(e.ctrlKey&&e.key.toLowerCase()==='l'){e.preventDefault();go('Your Library')}
      if(e.key==='Escape')setMenu(null);
    };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[dialog,update]);
  const activeTheme=validTheme(player.track?.trackTheme)?player.track.trackTheme:prefs.theme;
  const style={'--bg':activeTheme.bg,'--panel':activeTheme.panel,'--sidebar':activeTheme.sidebar,'--card':activeTheme.card,'--accent':activeTheme.accent,'--text':activeTheme.text,'--muted':activeTheme.muted,'--border':activeTheme.border,'--radius':activeTheme.radius+'px','--space':activeTheme.spacing+'px','--sidebar-width':(prefs.collapsed?68:prefs.sidebarWidth)+'px','--player-height':prefs.playerHeight+'px','--font':prefs.font,'--heading-font':prefs.headingFont,'--font-size':prefs.fontSize+'px','--letter':prefs.letterSpacing+'px','--line':prefs.lineHeight,'--weight':prefs.weight,'--motion':(prefs.reducedMotion?0:prefs.motion)+'ms','--blur':activeTheme.blur+'px'} as React.CSSProperties;
  const playlist=store.playlists.find(p=>p.id===playlistId);
  const libraryProps={store,query,play:player.play,favorite,menu:menuOpen,addFolder,newPlaylist,openPlaylist};
  const showLibrary=!!query||['Your Library','Songs','Albums','Artists','Genres','Favorites','Recently Played'].includes(page);
  const details=playlist?.trackIds.map(id=>store.tracks.find(t=>t.id===id)).filter((t):t is Track=>!!t)||[];
  return <div className="app" style={style} onClick={()=>{if(menu)setMenu(null)}}>
    <Sidebar page={page} go={go} prefs={prefs} update={update} count={store.tracks.length}/>
    <main className="main"><Toolbar query={query} setQuery={setQuery} focus={search} openMini={()=>void call('mini')}/>
      <div className="scroll-area" key={query?'search':page}>
        {!ready?<div className="large-empty"><Brand/><p>Opening your workspace…</p></div>:
        showLibrary?<LibraryView key={query?'search':page} page={query?'Search results':page} {...libraryProps}/>:
        page==='Home'?<HomeView store={store} prefs={prefs} go={go} addFolder={addFolder} play={player.play}/>:
        page==='Settings'?<SettingsView prefs={prefs} update={update} undo={undo} redo={redo} notify={notify}/>:
        page==='Spotify'?<SpotifyConnect prefs={prefs} update={update} notify={notify}/>:
        page==='Install'?<InstallView prefs={prefs} update={update} notify={notify}/>:
        page==='Lyrics & Themes'?<LyricsThemesView prefs={prefs} update={update} notify={notify} store={store} edit={t=>edit(t,true)}/>:
        page==='Equalizer'?<EqualizerView prefs={prefs} update={update} notify={notify}/>:
        page==='Visualizers'?<VisualizerView prefs={prefs} update={update} engine={player.engine}/>:
        page==='Folders'?<div className="content-view"><div className="view-heading"><div className="overline">LOCAL SOURCES</div><h1>Folders</h1><p>Manage the folders VYBE watches for music.</p></div><div className="setting-row"><button className="primary" onClick={addFolder}><FolderPlus size={17}/> Add folder</button><button className="secondary" onClick={()=>void call<{errors:string[]}[]>('rescan').then(r=>r&&notify(r.some(x=>x.errors.length)?'Scan finished with errors':'Library is up to date'))}>Refresh library</button></div>
          {store.roots.map(r=><div className="setting-panel folder-row" key={r}><Folder size={21}/><span>{r}</span><button className="secondary" onClick={()=>{setFormName(r);setDialog('removeRoot')}}>Remove</button></div>)}</div>:
        page==='Playlists'?<div className="content-view"><div className="view-heading"><div className="overline">CURATED COLLECTIONS</div><h1>Playlists</h1><p>Your saved listening sequences.</p></div>
          <div className="setting-row"><button className="primary" onClick={newPlaylist}><Plus size={17}/> New playlist</button><button className="secondary" onClick={()=>void call<{count:number}>('import',{kind:'m3u'}).then(r=>r&&notify(`Imported ${r.count} tracks`))}>Import M3U</button></div>
          <div className="album-grid">{store.playlists.map(p=><button className="track-card" key={p.id} onClick={()=>openPlaylist(p.id)}><div className="playlist-art" style={{background:p.color}}><ListMusic size={38}/></div><strong>{p.name}</strong><small>{p.trackIds.length} tracks</small></button>)}</div>
          {!store.playlists.length&&<div className="large-empty"><ListMusic size={28}/><h3>No playlists yet</h3><p>Create a playlist or import an M3U file.</p></div>}</div>:
        page==='Playlist detail'&&playlist?<div className="content-view"><div className="view-heading"><div className="overline">PLAYLIST</div><h1>{playlist.name}</h1><p>{playlist.description||details.length+' tracks'}</p></div>
          <div className="setting-row"><button className="primary" disabled={!details.length} onClick={()=>player.play(details[0].id,playlist.trackIds)}><Play size={16}/> Play</button>
            <button className="secondary" onClick={()=>{setFormName(playlist.name);setDialog('rename')}}>Rename</button>
            <button className="secondary" onClick={()=>void call('export',{kind:'m3u',id:playlist.id})}>Export M3U</button>
            <button className="secondary" onClick={()=>void call('playlist',{name:playlist.name+' copy',trackIds:playlist.trackIds,color:playlist.color})}>Duplicate</button>
            <button className="secondary" onClick={()=>setDialog('deletePlaylist')}>Delete</button></div>
          <TrackList tracks={details} play={player.play} favorite={favorite} menu={menuOpen}/></div>:
        page==='Listening Statistics'?<Stats store={store}/>:
        <div className="content-view"><div className="view-heading"><div className="overline">LOCAL DISCOVERY</div><h1>Discover</h1><p>Explore connections in your own collection.</p></div>
          <TrackList tracks={store.tracks.filter(t=>!t.missing).slice(0,30)} play={player.play} favorite={favorite} menu={menuOpen}/>
          {!store.tracks.length&&<div className="large-empty"><Music2 size={26}/><h3>Add music to discover your collection</h3><button className="primary" onClick={addFolder}>Add folder</button></div>}</div>}
      </div>
    </main>
    <PlayerBar player={player} prefs={prefs} update={update} expand={()=>setDialog('now')} queueOpen={()=>setDialog('queue')}/>
    {scan&&<div className="scan-pill">{scan}</div>}{toast&&<div className="toast" role="status">{toast}</div>}
    {menu&&<div className="context-menu" style={{left:Math.max(4,menu.x),top:Math.max(4,menu.y)}} onClick={e=>e.stopPropagation()}>
      {[['Play next',()=>player.addQueue(menu.t.id,true)],['Add to queue',()=>player.addQueue(menu.t.id)],['Add to playlist',()=>{setSelected(menu.t);setDialog('addPlaylist')}],['Edit metadata',()=>edit(menu.t)],['Edit lyrics',()=>edit(menu.t,true)],['Change artwork',()=>void call('artwork',{id:menu.t.id})],['Download local copy',()=>void call<boolean>('saveCopy',{id:menu.t.id}).then(r=>r&&notify('Local copy saved'))]].map(([label,fn])=><button key={label as string} onClick={()=>{(fn as ()=>void)();setMenu(null)}}>{label as string}</button>)}
    </div>}
    {(dialog==='now'||dialog==='queue')&&<NowPlaying player={player} prefs={prefs} store={store} queueOnly={dialog==='queue'} close={()=>setDialog('')} editLyrics={()=>player.track&&edit(player.track,true)} download={()=>player.track&&void call<boolean>('saveCopy',{id:player.track.id}).then(r=>r&&notify('Local copy saved'))}/>}
    {(dialog==='playlist'||dialog==='rename')&&<Modal title={dialog==='playlist'?'Create playlist':'Rename playlist'} onClose={()=>setDialog('')}><form onSubmit={e=>{e.preventDefault();void call('playlist',{id:dialog==='rename'?playlist?.id:undefined,name:formName,trackIds:dialog==='rename'?playlist?.trackIds:[]}).then(r=>{if(r){setDialog('');if(dialog==='playlist')go('Playlists')}})}}><input autoFocus value={formName} onChange={e=>setFormName(e.target.value)} placeholder="Playlist name" required/><button className="primary" type="submit">Save playlist</button></form></Modal>}
    {(dialog==='edit'||dialog==='lyrics')&&selected&&<Modal title={dialog==='lyrics'?'Edit lyrics':'Edit track metadata'} onClose={()=>setDialog('')}><form onSubmit={e=>{e.preventDefault();void call('edit',{id:selected.id,values:formValues}).then(r=>r&&setDialog(''))}}>
      {Object.entries(formValues).map(([k,v])=><label className="setting-field" key={k}>{k}{k==='lyrics'?<textarea rows={10} value={v} onChange={e=>setFormValues({...formValues,[k]:e.target.value})}/>:<input value={v} onChange={e=>setFormValues({...formValues,[k]:e.target.value})}/>}</label>)}
      <p>Edits are stored in VYBE. Original audio files stay unchanged.</p><button className="primary" type="submit">Save changes</button></form></Modal>}
    {dialog==='addPlaylist'&&selected&&<Modal title="Add to playlist" onClose={()=>setDialog('')}>{store.playlists.map(p=><button className="nav-edit" key={p.id} onClick={()=>void call('playlist',{...p,trackIds:[...p.trackIds,selected.id]}).then(r=>{if(r){setDialog('');notify('Added to playlist')}})}>{p.name}<ArrowRight size={16}/></button>)}{!store.playlists.length&&<p>Create a playlist first.</p>}<button className="primary" onClick={newPlaylist}><Plus size={16}/> New playlist</button></Modal>}
    {(dialog==='removeRoot'||dialog==='deletePlaylist')&&<Modal title={dialog==='removeRoot'?'Remove folder from library?':'Delete playlist?'} onClose={()=>setDialog('')}><p>{dialog==='removeRoot'?'Indexed tracks and their library history will be removed. Music files stay on disk.':'This removes the playlist. Your music files stay on disk.'}</p><button className="primary" onClick={()=>void call(dialog==='removeRoot'?'removeRoot':'deletePlaylist',dialog==='removeRoot'?{path:formName}:{id:playlistId}).then(r=>{if(r){setDialog('');if(dialog==='deletePlaylist')go('Playlists')}})}>Confirm removal</button></Modal>}
  </div>
}
function Stats({store}:{store:Store}) {
  const seconds=store.history.reduce((s,h)=>s+h.seconds,0);
  const counts=new Map<number,number>();for(const h of store.history)counts.set(h.trackId,(counts.get(h.trackId)||0)+h.seconds);
  const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,10);
  return <div className="content-view"><div className="view-heading"><div className="overline">LISTENING INSIGHTS</div><h1>Listening statistics</h1><p>Activity recorded during local playback.</p></div><div className="setting-panel"><h3>{(seconds/3600).toFixed(1)} hours</h3><p>Total listening time · {store.history.length} sessions</p></div>
    {top.map(([id,s])=><div className="nav-edit" key={id}><strong>{store.tracks.find(t=>t.id===id)?.title||'Unavailable'}</strong><span>{Math.round(s/60)} min</span></div>)}</div>
}
createRoot(document.getElementById('root')!).render(location.search.includes('mini=1')?<Mini/>:<App/>);
