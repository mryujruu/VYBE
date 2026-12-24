import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Disc3, Music2, Mic2, Heart, ListMusic, X } from 'lucide-react';
import { artUrl, type Track } from './types';
import type { AudioEngine } from './audio';

export function Brand({small=false}:{small?:boolean}) {return <div className={'brand '+(small?'small':'')}><span className="brand-mark"><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M5 10 17 30c1.3 2.2 3.9 2.2 5.2 0L35 10h-6.5L19.7 25 11 10Z" fill="currentColor"/><path d="m16 10 4 7 4-7" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/></svg></span>{!small&&<span>VYBE<span className="brand-dot">.</span></span>}</div>}
export function Artwork({track,className=''}:{track?:Track;className?:string}) {
  return <div className={'artwork '+className}>{artUrl(track)?<img src={artUrl(track)} alt="" loading="lazy"/>:<Disc3 size="42%" strokeWidth={1.2}/>}</div>
}
export function HeroArt() {return <svg className="hero-art" viewBox="0 0 510 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="metal" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#e5ddff"/><stop offset=".16" stopColor="#9583ff"/><stop offset=".32" stopColor="#332264"/><stop offset=".48" stopColor="#b5a4ff"/><stop offset=".59" stopColor="#4c3687"/><stop offset=".79" stopColor="#17102e"/><stop offset="1" stopColor="#aa83ff"/></linearGradient>
    <radialGradient id="vinyl"><stop stopColor="#252044"/><stop offset=".25" stopColor="#17132f"/><stop offset=".7" stopColor="#302253"/><stop offset="1" stopColor="#18122f"/></radialGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c8b7ff" stopOpacity=".75"/><stop offset=".5" stopColor="#8872ff" stopOpacity="0"/><stop offset="1" stopColor="#fdabff" stopOpacity=".4"/></linearGradient>
    <filter id="shadow"><feGaussianBlur stdDeviation="12"/></filter>
  </defs>
  <ellipse cx="300" cy="242" rx="174" ry="24" fill="#08061b" opacity=".7" filter="url(#shadow)"/>
  <g transform="translate(292 134) rotate(-23) scale(1 .74)">
    <circle r="153" fill="url(#metal)"/><circle r="147" fill="url(#vinyl)" stroke="#aa94ff" strokeWidth="1.2"/>
    {Array.from({length:35},(_,i)=><circle key={i} r={49+i*2.75} fill="none" stroke={i%3===0?'#a58cff':'#7160a6'} strokeOpacity={i%3===0?.31:.18} strokeWidth=".8"/>)}
    <path d="M0 0 -132 -65 A147 147 0 0 1 -46 -139Z M0 0 118 87 A147 147 0 0 1 46 139Z" fill="url(#shine)" opacity=".85"/>
    <circle r="42" fill="url(#metal)" stroke="#c1afff" strokeWidth="1"/><circle r="32" fill="#7560ce"/><circle r="24" fill="none" stroke="#c8b9ff" strokeOpacity=".6" strokeWidth="1"/>
    <circle r="7" fill="#16102c" stroke="#d4c5ff" strokeWidth="2"/>
  </g>
  <path d="M88 226C147 270 335 264 444 181S490 61 443 52" stroke="#ae93ff" strokeOpacity=".46" fill="none" strokeWidth="1.2"/>
  <circle cx="443" cy="52" r="3" fill="#ddceff"/><circle cx="90" cy="226" r="2.5" fill="#b7a5ff"/>
</svg>}
const collectionIcons=[Music2,Disc3,Mic2,Heart,ListMusic];
export function CollectionCard({name,count,index,onClick}:{name:string;count:number;index:number;onClick:()=>void}) {
  const Icon=collectionIcons[index%collectionIcons.length];
  return <button className={'collection c'+index} onClick={onClick}><span className="collection-orbit"><Icon size={25} strokeWidth={1.65}/></span><span className="collection-label"><strong>{name}</strong><small>{count} {count===1?'item':'items'}</small></span><span className="collection-arrow">↗</span></button>
}
export function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}) {
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',f);return()=>window.removeEventListener('keydown',f)},[onClose]);
  return <div className="overlay" onMouseDown={onClose}><section role="dialog" aria-modal="true" aria-label={title} className={'modal '+(wide?'wide':'')} onMouseDown={e=>e.stopPropagation()}><header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={19}/></button></header>{children}</section></div>
}
export function Visualizer({engine,mode='Spectrum',sensitivity=1}:{engine:RefObject<AudioEngine|null>;mode?:string;sensitivity?:number}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=canvas.current;if(!c)return;const ctx=c.getContext('2d');if(!ctx)return;
    let frame=0;const bins=new Uint8Array(1024),wave=new Uint8Array(2048);
    const draw=()=>{
      const w=c.clientWidth,h=c.clientHeight,d=Math.min(window.devicePixelRatio||1,2);
      if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
      ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
      const a=engine.current?.analyser;if(a){
        a.getByteFrequencyData(bins);a.getByteTimeDomainData(wave);
        const color=getComputedStyle(c).getPropertyValue('--accent').trim()||'#ad99ff';
        ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=2;
        if(mode==='Waveform'){ctx.beginPath();for(let i=0;i<w;i++){const y=h/2+(wave[Math.floor(i/w*wave.length)]-128)/128*h*.42; i?ctx.lineTo(i,y):ctx.moveTo(i,y)}ctx.stroke()}
        else if(mode==='Circular'){const r=Math.min(w,h)*.24;for(let i=0;i<96;i++){const angle=i/96*Math.PI*2;const len=bins[i*4]/255*r*.8*sensitivity;ctx.beginPath();ctx.moveTo(w/2+Math.cos(angle)*r,h/2+Math.sin(angle)*r);ctx.lineTo(w/2+Math.cos(angle)*(r+len),h/2+Math.sin(angle)*(r+len));ctx.stroke()}}
        else {const n=64,gap=3,bw=(w-gap*(n-1))/n;for(let i=0;i<n;i++){const bh=Math.max(2,bins[Math.floor(i*5)]/255*h*.9*sensitivity);ctx.globalAlpha=.45+i/n*.55;ctx.beginPath();ctx.roundRect(i*(bw+gap),h-bh,bw,bh,Math.min(3,bw/2));ctx.fill()}ctx.globalAlpha=1}
      }
      frame=requestAnimationFrame(draw);
    };frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
  },[engine,mode,sensitivity]);
  return <canvas ref={canvas} className="visualizer"/>;
}
