import { useState } from 'react';
import { Activity, AudioLines, BarChart3, ChevronDown, CircleDot, Clock3, Compass, Disc3, Folder, Heart, Home, Library, ListMusic, ListOrdered, Menu, Mic2, Minus, Music2, PanelLeftClose, Search, Settings2, SlidersHorizontal, Sparkles, Square, X } from 'lucide-react';
import { Brand } from './components';
import { Palette, Plug, Package } from 'lucide-react';
import { NAV, type Preferences } from './types';
const icons:Record<string,typeof Home>={'Home':Home,'Discover':Compass,'Your Library':Library,'Recently Played':Clock3,'Songs':Music2,'Albums':Disc3,'Artists':Mic2,'Genres':ListOrdered,'Favorites':Heart,'Playlists':ListMusic,'Folders':Folder,'Listening Statistics':BarChart3,'Equalizer':SlidersHorizontal,'Visualizers':AudioLines,'Settings':Settings2};
Object.assign(icons,{'Lyrics & Themes':Palette,Spotify:Plug,Install:Package});
export function Sidebar({page,go,prefs,update,count}:{page:string;go:(p:string)=>void;prefs:Preferences;update:(v:Partial<Preferences>)=>void;count:number}) {
  return <aside className="sidebar">
    <div className="sidebar-brand"><Brand small={prefs.collapsed}/><button className="collapse-btn" title={prefs.collapsed?'Expand sidebar':'Collapse sidebar'} onClick={()=>update({collapsed:!prefs.collapsed})}><PanelLeftClose size={17}/></button></div>
    <div className="nav-scroll">
      <div className="nav-caption">{!prefs.collapsed&&'WORKSPACE'}</div>
      {prefs.nav.filter(n=>!prefs.hidden.includes(n)).map((n,i)=>{
        const Icon=icons[n]||CircleDot;
        const section=!prefs.collapsed&&['Your Library','Listening Statistics','Lyrics & Themes','Settings'].includes(n);
        return <div key={n}>{section&&<div className="nav-caption section-caption">{n==='Your Library'?'Collection':n==='Settings'?'Preferences':n==='Lyrics & Themes'?'Music tools':'Studio'}</div>}
          <button className={'nav-item '+(page===n?'active':'')} title={n} onClick={()=>go(n)}><Icon size={19} strokeWidth={1.75}/>{!prefs.collapsed&&<span>{n}</span>}{page===n&&!prefs.collapsed&&<i/>}</button>
        </div>;
      })}
    </div>
    <div className="sidebar-foot"><span className="local-indicator"><span/></span>{!prefs.collapsed&&<div><strong>Local workspace</strong><small>{count.toLocaleString()} tracks indexed</small></div>}</div>
  </aside>
}
export function Toolbar({query,setQuery,focus,openMini}:{query:string;setQuery:(q:string)=>void;focus:React.RefObject<HTMLInputElement|null>;openMini:()=>void}) {
  const win=(action:string)=>void window.vybe.call('window',{action});
  return <header className="toolbar">
    <div className="searchbox"><Search size={19}/><input ref={focus} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search your library..." aria-label="Search your library"/>{query?<button onClick={()=>setQuery('')} aria-label="Clear search"><X size={15}/></button>:<kbd>Ctrl K</kbd>}</div>
    <div className="toolbar-right"><button className="mini-toggle" onClick={openMini} title="Open mini player"><Square size={15}/><span>Mini player</span></button><span className="toolbar-sep"/>
      <div className="window-controls"><button onClick={()=>win('minimize')} aria-label="Minimize"><Minus size={16}/></button><button onClick={()=>win('maximize')} aria-label="Maximize"><Square size={13}/></button><button className="close-win" onClick={()=>win('close')} aria-label="Close window"><X size={17}/></button></div>
    </div>
  </header>
}
