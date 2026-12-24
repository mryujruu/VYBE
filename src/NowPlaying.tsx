import { useState } from 'react';
import { ArrowDown, ArrowUp, Download, ListMusic, Music2, Pause, Play, SkipBack, SkipForward, Trash2 } from 'lucide-react';
import { Artwork, Modal, Visualizer } from './components';
import { parseLyrics } from './lyrics';
import { formatTime, type Preferences, type Store } from './types';
import type { usePlayer } from './usePlayer';
type Player=ReturnType<typeof usePlayer>;
export function NowPlaying({player:p,prefs,store,close,queueOnly,editLyrics,download}:{player:Player;prefs:Preferences;store:Store;close:()=>void;queueOnly:boolean;editLyrics:()=>void;download:()=>void}) {
  const [tab,setTab]=useState(queueOnly?'Queue':'Lyrics');
  const lines=parseLyrics(p.track?.lyrics||'');const current=lines.reduce((a,l,i)=>l.time!==null&&l.time<=p.time?i:a,-1);
  const move=(i:number,d:number)=>p.setQueue(q=>{const a=[...q],j=i+d;if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];return a});
  return <Modal title={queueOnly?'Play queue':'Now playing'} onClose={close} wide>
    {!queueOnly&&<div className="now-grid"><div><Artwork track={p.track} className="now-art"/><h2>{p.track?.title||'Nothing playing'}</h2><p>{p.track?.artist||'Select a track from your library'}</p>
      <button className="secondary" disabled={!p.track} onClick={download}><Download size={16}/> Download local copy</button>
      <div className="transport-buttons"><button className="icon-btn" onClick={p.prev}><SkipBack size={20}/></button><button className="play-btn" onClick={p.toggle}>{p.playing?<Pause size={20}/>:<Play size={20}/>}</button><button className="icon-btn" onClick={()=>p.next()}><SkipForward size={20}/></button></div>
      <div className="progress"><small>{formatTime(p.time)}</small><input type="range" min="0" max={p.duration||1} value={Math.min(p.time,p.duration||1)} onChange={e=>p.seek(Number(e.target.value))}/><small>{formatTime(p.duration)}</small></div>
    </div><div><div className="tabs">{['Lyrics','Queue','Visual'].map(n=><button className={tab===n?'active':''} onClick={()=>setTab(n)} key={n}>{n}</button>)}</div>
      {tab==='Lyrics'&&<div className="lyrics-panel">{lines.length?lines.map((l,i)=><p key={i} className={i===current&&l.time!==null?'lyric-active':''} onClick={()=>{if(l.time!==null)p.seek(l.time)}}>{l.text}</p>):<p>No lyrics saved for this track.</p>}<button className="secondary" disabled={!p.track} onClick={editLyrics}>Edit lyrics</button></div>}
      {tab==='Visual'&&<div className="visual-stage"><Visualizer engine={p.engine} mode={prefs.visualizer} sensitivity={prefs.sensitivity}/></div>}
    </div></div>}
    {(queueOnly||tab==='Queue')&&<div className="queue-list"><div className="setting-row"><ListMusic size={19}/><strong>Queue · {p.queue.length} tracks</strong><div className="tool-spacer"/><button className="secondary" onClick={()=>p.setQueue([])}>Clear</button></div>
      {p.queue.map((id,i)=>{const t=store.tracks.find(t=>t.id===id);return <div className="queue-row" key={i}><button className="row-title" onClick={()=>p.play(id)}><Artwork track={t}/><span><strong>{t?.title||'Unavailable'}</strong><small>{t?.artist}</small></span></button>
        <button className="icon-btn" onClick={()=>move(i,-1)} title="Move up"><ArrowUp size={16}/></button><button className="icon-btn" onClick={()=>move(i,1)} title="Move down"><ArrowDown size={16}/></button><button className="icon-btn" onClick={()=>p.setQueue(q=>q.filter((_,j)=>j!==i))} title="Remove"><Trash2 size={16}/></button></div>})}
      {!p.queue.length&&<p>The queue is empty.</p>}
    </div>}
  </Modal>
}
