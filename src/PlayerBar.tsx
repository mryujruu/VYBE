import { useState } from 'react';
import { AudioLines, ChevronUp, ListMusic, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { Artwork } from './components';
import { formatTime, type Preferences } from './types';
import type { usePlayer } from './usePlayer';
export function PlayerBar({player,prefs,update,expand,queueOpen}:{player:ReturnType<typeof usePlayer>;prefs:Preferences;update:(v:Partial<Preferences>)=>void;expand:()=>void;queueOpen:()=>void}) {
  const p=player;
  return <footer className="player-bar">
    <button className="player-track" onClick={expand} title="Open Now Playing"><Artwork track={p.track}/><span><strong>{p.track?.title||'Nothing playing'}</strong><small>{p.track?.artist||'Select a track to start'}</small></span><ChevronUp className="expand-cue" size={16}/></button>
    <div className="transport">
      <div className="transport-buttons">
        <button className={'icon-btn '+(p.shuffle?'selected':'')} onClick={()=>p.setShuffle(!p.shuffle)} title="Shuffle"><Shuffle size={17}/></button>
        <button className="icon-btn" onClick={p.prev} title="Previous"><SkipBack size={19} fill="currentColor"/></button>
        <button className="play-btn" onClick={p.toggle} title={p.playing?'Pause':'Play'}>{p.playing?<Pause size={20} fill="currentColor"/>:<Play size={20} fill="currentColor"/>}</button>
        <button className="icon-btn" onClick={()=>p.next()} title="Next"><SkipForward size={19} fill="currentColor"/></button>
        <button className={'icon-btn '+(p.repeat!=='off'?'selected':'')} onClick={()=>p.setRepeat(p.repeat==='off'?'all':p.repeat==='all'?'one':'off')} title={'Repeat: '+p.repeat}>{p.repeat==='one'?<Repeat1 size={17}/>:<Repeat size={17}/>}</button>
      </div>
      <div className="progress"><small>{formatTime(p.time)}</small><input aria-label="Seek" type="range" min={0} max={p.duration||1} step=".1" value={Math.min(p.time,p.duration||1)} onChange={e=>p.seek(Number(e.target.value))} style={{'--range':(p.duration?p.time/p.duration*100:0)+'%'} as React.CSSProperties}/><small>{formatTime(p.duration)}</small></div>
    </div>
    <div className="player-tools"><button className="icon-btn" onClick={queueOpen} title="Queue"><ListMusic size={19}/></button><button className="icon-btn" onClick={expand} title="Now Playing"><AudioLines size={19}/></button>
      <button className="icon-btn" onClick={()=>update({volume:prefs.volume?0:.75})} title="Mute or unmute">{prefs.volume?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
      <input className="volume" aria-label="Volume" type="range" min="0" max="1" step=".01" value={prefs.volume} onChange={e=>update({volume:Number(e.target.value)})} style={{'--range':prefs.volume*100+'%'} as React.CSSProperties}/>
    </div>
  </footer>
}
