import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Download, RotateCcw, Save, Upload } from 'lucide-react';
import { defaults, themes, validTheme } from './themes';
import { Modal, Visualizer } from './components';
import { type Preferences, type Theme } from './types';
import type { AudioEngine } from './audio';
import { frequencies } from './audio';
import { Updates } from './Updates';

type StudioProps={prefs:Preferences;update:(p:Partial<Preferences>)=>void;undo:()=>void;redo:()=>void;notify:(s:string)=>void};
export function SettingsView({prefs:p,update,undo,redo,notify}:StudioProps) {
  const [tab,setTab]=useState('Theme'),[fonts,setFonts]=useState<string[]>(['Segoe UI']),[name,setName]=useState('My theme');
  const [restore,setRestore]=useState<unknown>(null),[parts,setParts]=useState(['settings','playlists','history']);
  useEffect(()=>{void window.vybe.call<string[]>('fonts').then(setFonts).catch(()=>{})},[]);
  const theme=(v:Partial<Theme>)=>update({theme:{...p.theme,...v}});
  const call=async(op:string,arg:unknown)=>{try{return await window.vybe.call(op,arg)}catch(e){notify(String(e));return null}};
  const move=(n:string,d:number)=>{const a=[...p.nav],i=a.indexOf(n),j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];update({nav:a})};
  return <div className="content-view studio"><div className="view-heading"><div className="overline">PERSONALIZATION</div><h1>Settings studio</h1><p>Shape the look, feel, and behavior of your workspace.</p></div>
    <div className="tabs">{['Theme','Typography','Motion','Layout','Data','Updates'].map(n=><button key={n} className={tab===n?'active':''} onClick={()=>setTab(n)}>{n}</button>)}</div>
    {tab==='Updates'&&<Updates notify={notify} prefs={p} update={update}/>}
    <div className="studio-actions"><button className="secondary" onClick={undo}>Undo</button><button className="secondary" onClick={redo}>Redo</button><button className="secondary" onClick={()=>update({...defaults,volume:p.volume})}><RotateCcw size={15}/> Reset</button></div>
    {tab==='Theme'&&<>
      <section className="setting-panel"><h3>Theme library</h3><p>Choose a palette for the entire interface.</p><div className="theme-grid">{[...themes,...p.presets.filter(validTheme)].map((t,i)=><button key={i} className={'theme-tile '+(p.theme.name===t.name?'chosen':'')} onClick={()=>update({theme:t})}><span className="swatches" style={{background:t.bg}}><i style={{background:t.sidebar}}/><i style={{background:t.card}}/><i style={{background:t.accent}}/></span><strong>{t.name}</strong></button>)}</div></section>
      <section className="setting-panel"><h3>Theme editor</h3><p>Changes preview immediately throughout VYBE.</p><div className="color-grid">{(['bg','panel','sidebar','card','accent','text','muted','border'] as const).map(k=><label key={k}><input type="color" value={p.theme[k]} onChange={e=>theme({[k]:e.target.value})}/><span>{k}</span></label>)}</div>
        <div className="setting-row"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Preset name"/><button className="primary" onClick={()=>{if(!name.trim())return;const t={...p.theme,name:name.trim()};update({theme:t,presets:[...p.presets.filter(x=>x.name!==t.name),t]});notify('Theme preset saved')}}><Save size={16}/> Save preset</button></div>
        <div className="setting-row"><button className="secondary" onClick={()=>void call('export',{kind:'theme',data:p.theme})}><Download size={16}/> Export theme</button><button className="secondary" onClick={async()=>{const t=await call('import',{kind:'theme'});if(validTheme(t))update({theme:t});else if(t)notify('Invalid theme values')}}><Upload size={16}/> Import theme</button></div>
      </section>
    </>}
    {tab==='Typography'&&<section className="setting-panel"><h3>Typography studio</h3><p>Choose from fonts installed on this device.</p>
      {(['font','headingFont'] as const).map(k=><label className="setting-field" key={k}>{k==='font'?'Interface font':'Heading font'}<select value={p[k]} onChange={e=>update({[k]:e.target.value})}>{[...new Set([p[k],...fonts])].map(f=><option key={f}>{f}</option>)}</select></label>)}
      <Slider label="Text size" value={p.fontSize} min={11} max={22} step={1} change={v=>update({fontSize:v})}/>
      <Slider label="Font weight" value={p.weight} min={300} max={800} step={100} change={v=>update({weight:v})}/>
      <Slider label="Letter spacing" value={p.letterSpacing} min={-1} max={3} step={.1} change={v=>update({letterSpacing:v})}/>
      <Slider label="Line height" value={p.lineHeight} min={1} max={2} step={.05} change={v=>update({lineHeight:v})}/>
      <div className="preview-text">The quick brown fox jumps over the lazy dog.</div>
    </section>}
    {tab==='Motion'&&<section className="setting-panel"><h3>Motion studio</h3><label className="setting-row"><input type="checkbox" checked={p.reducedMotion} onChange={e=>update({reducedMotion:e.target.checked})}/> Reduce motion</label>
      <Slider label="Transition duration (ms)" value={p.motion} min={0} max={600} step={10} change={v=>update({motion:v})}/>
    </section>}
    {tab==='Layout'&&<>
      <section className="setting-panel"><h3>Interface layout</h3>
        <Slider label="Sidebar width" value={p.sidebarWidth} min={180} max={340} step={4} change={v=>update({sidebarWidth:v})}/>
        <Slider label="Player height" value={p.playerHeight} min={72} max={120} step={2} change={v=>update({playerHeight:v})}/>
        <Slider label="Corner radius" value={p.theme.radius} min={0} max={32} step={1} change={v=>theme({radius:v})}/>
        <Slider label="Spacing" value={p.theme.spacing} min={8} max={32} step={1} change={v=>theme({spacing:v})}/>
        <Slider label="Glass blur" value={p.theme.blur} min={0} max={32} step={1} change={v=>theme({blur:v})}/>
        <label className="setting-row"><input type="checkbox" checked={p.collapsed} onChange={e=>update({collapsed:e.target.checked})}/> Collapse sidebar</label>
      </section>
      <section className="setting-panel"><h3>Navigation</h3><p>Reorder or hide sidebar sections.</p>{p.nav.map(n=><div className="nav-edit" key={n}><label><input type="checkbox" checked={!p.hidden.includes(n)} onChange={e=>update({hidden:e.target.checked?p.hidden.filter(x=>x!==n):[...p.hidden,n]})}/> {n}</label><button className="icon-btn" onClick={()=>move(n,-1)} aria-label={'Move '+n+' up'}><ArrowUp size={15}/></button><button className="icon-btn" onClick={()=>move(n,1)} aria-label={'Move '+n+' down'}><ArrowDown size={15}/></button></div>)}</section>
      <section className="setting-panel"><h3>Home sections</h3>{defaults.homeSections.map(n=><label className="setting-row" key={n}><input type="checkbox" checked={p.homeSections.includes(n)} onChange={e=>update({homeSections:e.target.checked?[...p.homeSections,n]:p.homeSections.filter(x=>x!==n)})}/> {n}</label>)}
        {p.homeSections.map((n,i)=><div className="nav-edit" key={n}>{n}<button className="icon-btn" onClick={()=>{if(i){const a=[...p.homeSections];[a[i-1],a[i]]=[a[i],a[i-1]];update({homeSections:a})}}} aria-label={'Move '+n+' up'}><ArrowUp size={15}/></button></div>)}</section>
    </>}
    {tab==='Data'&&<section className="setting-panel"><h3>Backup and restore</h3><p>Backups contain library paths, settings, playlists and listening history. Music files remain untouched.</p>
      <div className="setting-row"><button className="primary" onClick={()=>void call('export',{kind:'backup'})}><Download size={16}/> Export backup</button><button className="secondary" onClick={async()=>{const b=await call('import',{kind:'backup'});if(b)setRestore(b)}}><Upload size={16}/> Preview restore</button></div>
    </section>}
    {restore!==null&&<Modal title="Restore backup" onClose={()=>setRestore(null)}><p>Restore selected sections from this backup. Playlists and history are added to existing data. Tracks must already be indexed at the same paths.</p>
      <pre className="preview-text">{JSON.stringify({format:(restore as {format?:string}).format,version:(restore as {version?:number}).version,created:(restore as {created?:string}).created},null,2)}</pre>
      {['settings','playlists','history'].map(n=><label className="setting-row" key={n}><input type="checkbox" checked={parts.includes(n)} onChange={e=>setParts(e.target.checked?[...parts,n]:parts.filter(x=>x!==n))}/> {n}</label>)}
      <button className="primary" onClick={async()=>{if(await call('restore',{data:restore,sections:parts})){setRestore(null);notify('Backup restored')}}}>Restore selected sections</button></Modal>}
  </div>
}
export function Slider({label,value,min,max,step,change}:{label:string;value:number;min:number;max:number;step:number;change:(v:number)=>void}) {
  return <label className="slider-field"><span>{label}<strong>{Number(value.toFixed(2))}</strong></span><input type="range" min={min} max={max} step={step} value={value} onChange={e=>change(Number(e.target.value))} style={{'--range':(value-min)/(max-min)*100+'%'} as React.CSSProperties}/></label>
}
const eqPresets:Record<string,number[]>={Flat:[0,0,0,0,0,0,0,0,0,0],Rock:[5,4,3,1,-1,-1,1,3,4,4],Pop:[-1,2,4,3,1,-1,-1,1,2,2],Classical:[4,3,2,1,-2,-2,0,2,3,4],Jazz:[3,2,1,2,-2,-2,0,2,3,4],Electronic:[5,4,1,0,-2,1,0,2,4,5],'Bass Boost':[7,6,4,2,0,0,0,0,0,0],Vocal:[-2,-1,0,2,4,4,3,1,-1,-2]};
export function EqualizerView({prefs:p,update,notify}:Pick<StudioProps,'prefs'|'update'|'notify'>) {
  const [preset,setPreset]=useState('Flat'),[custom,setCustom]=useState<Record<string,number[]>>({}),[name,setName]=useState('');
  useEffect(()=>{void window.vybe.call<Record<string,number[]>>('state').catch(()=>{});},[]);
  return <div className="content-view"><div className="view-heading"><div className="overline">SOUND STUDIO</div><h1>Equalizer</h1><p>Adjust the live signal across ten frequency bands.</p></div>
    <section className="setting-panel"><div className="setting-row"><label>Preset <select value={preset} onChange={e=>{setPreset(e.target.value);const v={...eqPresets,...custom}[e.target.value];if(v)update({eq:v})}}>{[...Object.keys(eqPresets),...Object.keys(custom),'Custom'].map(n=><option key={n}>{n}</option>)}</select></label></div>
      <div className="eq-bands">{frequencies.map((f,i)=><label key={f}><small>{p.eq[i]>0?'+':''}{p.eq[i]} dB</small><input aria-label={f+' Hz'} type="range" min="-12" max="12" step="1" value={p.eq[i]} onChange={e=>{const a=[...p.eq];a[i]=Number(e.target.value);setPreset('Custom');update({eq:a})}}/><strong>{f>=1000?f/1000+'k':f}</strong></label>)}</div>
      <Slider label="Preamp (dB)" value={p.preamp} min={-12} max={6} step={.5} change={v=>update({preamp:v})}/>
      <Slider label="Balance" value={p.balance} min={-1} max={1} step={.05} change={v=>update({balance:v})}/>
      <Slider label="Crossfade (seconds)" value={p.crossfade} min={0} max={12} step={1} change={v=>update({crossfade:v})}/>
      <Slider label="Playback speed" value={p.speed} min={.5} max={2} step={.05} change={v=>update({speed:v})}/>
      <div className="setting-row"><input placeholder="Preset name" value={name} onChange={e=>setName(e.target.value)}/><button className="secondary" onClick={()=>{if(!name.trim()||name in eqPresets||name==='Custom'){notify('Choose a unique preset name');return}setCustom({...custom,[name]:[...p.eq]});setPreset(name);setName('');notify('Equalizer preset saved for this session')}}>Save preset</button></div>
    </section></div>
}
export function VisualizerView({prefs:p,update,engine}:{prefs:Preferences;update:(v:Partial<Preferences>)=>void;engine:React.RefObject<AudioEngine|null>}) {
  const [full,setFull]=useState(false);
  return <div className="content-view"><div className="view-heading"><div className="overline">AUDIO REACTIVE</div><h1>Visualizers</h1><p>Visualize the live frequency and waveform data from playback.</p></div>
    <div className={'visual-stage '+(full?'visual-full':'')}><Visualizer engine={engine} mode={p.visualizer} sensitivity={p.sensitivity}/>{full&&<button className="secondary exit-full" onClick={()=>setFull(false)}>Exit fullscreen</button>}</div>
    <div className="setting-row">{['Spectrum','Circular','Waveform'].map(m=><button key={m} className={p.visualizer===m?'primary':'secondary'} onClick={()=>update({visualizer:m})}>{m}</button>)}<button className="secondary" onClick={()=>setFull(!full)}>Expand</button></div>
    <Slider label="Sensitivity" value={p.sensitivity} min={.2} max={3} step={.1} change={v=>update({sensitivity:v})}/>
  </div>
}
