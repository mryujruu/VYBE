import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './audio';
import type { Preferences, Store, Track } from './types';
export function usePlayer(store:Store,prefs:Preferences,notify:(s:string)=>void,ready:boolean) {
  const engine=useRef<AudioEngine|null>(null);
  const [id,setId]=useState<number|null>(null),[playing,setPlaying]=useState(false),[time,setTime]=useState(0),[duration,setDuration]=useState(0);
  const [queue,setQueue]=useState<number[]>([]),[shuffle,setShuffle]=useState(false),[repeat,setRepeat]=useState<'off'|'all'|'one'>('off');
  const live=useRef({store,prefs,id,queue,shuffle,repeat,notify});live.current={store,prefs,id,queue,shuffle,repeat,notify};
  const play=useCallback((trackId:number, list?:number[],fade=false,offset=0)=>{
    const t=live.current.store.tracks.find(x=>x.id===trackId&&!x.missing);
    if(!t){live.current.notify('This file is unavailable');return}
    if(list)setQueue(list.filter(n=>live.current.store.tracks.some(t=>t.id===n&&!t.missing)));
    setId(trackId);setTime(offset);setDuration(t.duration);void engine.current?.playTrack(t,fade,offset);
  },[]);
  const nextId=useCallback(()=>{
    const s=live.current;const q=s.queue.filter(n=>s.store.tracks.some(t=>t.id===n&&!t.missing));
    if(!q.length)return null;
    if(s.repeat==='one' && s.id!==null)return s.id;
    const index=q.indexOf(s.id??-1);
    if(s.shuffle&&q.length>1){const choices=q.filter(n=>n!==s.id);return choices[Math.floor(Math.random()*choices.length)]??null}
    return q[index+1]??(s.repeat==='all'?q[0]:null);
  },[]);
  const next=useCallback((fade=false)=>{const n=nextId();if(n!==null)play(n,undefined,fade);else setPlaying(false)},[nextId,play]);
  const prev=useCallback(()=>{
    if((engine.current && live.current.id!==null) && time>3){engine.current.seek(0);setTime(0);return}
    const s=live.current;const i=s.queue.indexOf(s.id??-1);if(i>0)play(s.queue[i-1]);else engine.current?.seek(0);
  },[play,time]);
  useEffect(()=>{
    if(!ready)return;
    const e=new AudioEngine({time:(t,d)=>{setTime(t);if(d)setDuration(d)},playing:setPlaying,
      ended:()=>next(),nearEnd:()=>next(true),error:m=>live.current.notify(m),
      session:(trackId,seconds)=>{void window.vybe.call('history',{id:trackId,seconds})}});
    engine.current=e;e.configure(live.current.prefs);
    const saved=live.current.store.settings.playerState as {id?:number;queue?:number[];time?:number}|undefined;
    if(saved?.id){const t=live.current.store.tracks.find(t=>t.id===saved.id&&!t.missing);if(t){setId(t.id);setQueue((saved.queue||[t.id]).filter(n=>live.current.store.tracks.some(t=>t.id===n&&!t.missing)));setDuration(t.duration);setTime(saved.time||0);e.prepare(t,saved.time||0)}}
    return ()=>{e.dispose();engine.current=null};
  },[ready,next]);
  useEffect(()=>{engine.current?.configure(prefs)},[prefs]);
  useEffect(()=>{
    if(shuffle||repeat==='one')return;
    const i=queue.indexOf(id??-1);const n=queue[i+1]??(repeat==='all'?queue[0]:undefined);
    engine.current?.preload(store.tracks.find(t=>t.id===n&&!t.missing));
  },[id,queue,store.tracks,shuffle,repeat,ready]);
  useEffect(()=>{
    if(!ready)return;
    const off=window.vybe.onAction(a=>{
      if(a.action==='toggle')void engine.current?.toggle();
      if(a.action==='next')next();
      if(a.action==='previous'){const s=live.current;const i=s.queue.indexOf(s.id??-1);if(i>0)play(s.queue[i-1]);else engine.current?.seek(0)}
    });return off;
  },[ready,next,play]);
  const addQueue=(trackId:number,asNext=false)=>setQueue(q=>{
    const copy=[...q];if(asNext){const i=copy.indexOf(live.current.id??-1);copy.splice(i+1,0,trackId)}else copy.push(trackId);return copy;
  });
  const seek=(t:number)=>{engine.current?.seek(t);setTime(t)};
  const toggle=()=>{if(id!==null)void engine.current?.toggle();else {const t=store.tracks.find(x=>!x.missing);if(t)play(t.id,store.tracks.filter(x=>!x.missing).map(x=>x.id))}};
  return {engine,id,track:store.tracks.find(t=>t.id===id) as Track|undefined,playing,time,duration,queue,setQueue,shuffle,setShuffle,repeat,setRepeat,play,next,prev,seek,toggle,addQueue};
}
