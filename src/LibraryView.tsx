import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowRight, AudioLines, FolderPlus, Grid2X2, Heart, List, MoreHorizontal, Play, Plus, Search, Shuffle, Sparkles } from 'lucide-react';
import { Artwork, CollectionCard, HeroArt } from './components';
import { formatTime, type Preferences, type Store, type Track } from './types';

export function HomeView({store,prefs,go,addFolder,play}:{store:Store;prefs:Preferences;go:(p:string)=>void;addFolder:()=>void;play:(id:number,ids?:number[])=>void}) {
  const recent=store.history.map(h=>store.tracks.find(t=>t.id===h.trackId)).filter((t):t is Track=>!!t&&!t.missing);
  const first=recent[0];const artists=new Set(store.tracks.map(t=>t.artist).filter(Boolean)).size,albums=new Set(store.tracks.map(t=>t.album).filter(Boolean)).size;
  const counts=[store.tracks.length,albums,artists,store.tracks.filter(t=>t.favorite).length];
  const sections:Record<string,Track[]>={'Continue listening':[...new Map(recent.map(t=>[t.id,t])).values()].slice(0,4),'Recently added':store.tracks.slice(0,4),'Favorites':store.tracks.filter(t=>t.favorite).slice(0,4),'Recommended':first?store.tracks.filter(t=>t.id!==first.id&&((first.genre&&t.genre===first.genre)||(first.artist&&t.artist===first.artist))).slice(0,4):[]};
  return <div className="home-view">
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> PERSONAL MUSIC SPACE</div>
        <h1>{first?'Pick up where you left off.':<>Your sound,<br/><em>in focus.</em></>}</h1>
        <p>{first?`${first.title} · ${first.artist||'Unknown artist'}`:'A home for your collection. Listen locally and shape the experience to suit you.'}</p>
        <div className="hero-actions"><button className="primary" onClick={()=>first?play(first.id,recent.map(t=>t.id)):addFolder()}>{first?<Play size={17} fill="currentColor"/>:<FolderPlus size={18}/>} {first?'Resume listening':'Add music folder'}</button>
          <button className="secondary" onClick={()=>go('Your Library')}>Explore library <ArrowRight size={16}/></button></div>
      </div><HeroArt/>
    </section>
    <section className="home-section"><div className="section-head"><div><div className="overline">BROWSE COLLECTIONS</div><h2>Your library</h2></div><button className="text-link" onClick={()=>go('Your Library')}>View library <ArrowRight size={15}/></button></div>
      <div className="collections">{['Songs','Albums','Artists','Favorites'].map((n,i)=><CollectionCard key={n} name={n} count={counts[i]} index={i} onClick={()=>go(n)}/>)}</div>
    </section>
    {prefs.homeSections.filter(n=>n in sections).map(n=><section className="home-section" key={n}>
      <div className="section-head"><div><div className="overline">{n==='Continue listening'?'LISTENING HISTORY':'YOUR COLLECTION'}</div><h2>{n}</h2></div>
        {!!sections[n].length&&<button className="text-link" onClick={()=>go(n==='Continue listening'?'Recently Played':n==='Favorites'?'Favorites':'Songs')}>View all <ArrowRight size={15}/></button>}</div>
      {sections[n].length?<div className="track-cards">{sections[n].map(t=><button className="track-card" key={t.id} onClick={()=>play(t.id,sections[n].map(x=>x.id))}><Artwork track={t}/><strong>{t.title}</strong><small>{t.artist||'Unknown artist'}</small></button>)}</div>:
        <div className="empty-strip"><div className="empty-icon">{n==='Continue listening'?<AudioLines size={23}/>:n==='Favorites'?<Heart size={23}/>:<Sparkles size={23}/>}</div><div><strong>{n==='Continue listening'?'Your listening journey starts here':n==='Recently added'?'No music added yet':n==='Favorites'?'No favorites yet':'Recommendations will appear here'}</strong><p>{n==='Continue listening'?'Tracks you play will be ready to resume here.':n==='Recently added'?'Add a folder to start building your collection.':n==='Favorites'?'Mark tracks with a heart to keep them close.':'Listen to your library to discover related tracks.'}</p></div>
          {n==='Recently added'&&<button className="text-link" onClick={addFolder}>Add folder <ArrowRight size={15}/></button>}</div>}
    </section>)}
  </div>
}
export function TrackList({tracks,play,favorite,menu}:{tracks:Track[];play:(id:number,ids?:number[])=>void;favorite:(t:Track)=>void;menu:(t:Track,x:number,y:number)=>void}) {
  return <div className="track-table"><div className="table-head"><span>#</span><span>Title</span><span>Album</span><span>Time</span><span/></div>
    {tracks.map((t,i)=><div className={'track-row '+(t.missing?'missing':'')} key={t.id} onContextMenu={e=>{e.preventDefault();menu(t,e.clientX,e.clientY)}}>
      <button className="row-play" onClick={()=>play(t.id,tracks.map(x=>x.id))} title="Play"><span>{i+1}</span><Play size={15} fill="currentColor"/></button>
      <button className="row-title" onClick={()=>play(t.id,tracks.map(x=>x.id))}><Artwork track={t}/><span><strong>{t.title}</strong><small>{t.artist||'Unknown artist'}{t.missing?' · Missing file':''}</small></span></button>
      <span className="row-album">{t.album||'—'}</span><small>{formatTime(t.duration)}</small>
      <div className="row-actions"><button className={'icon-btn '+(t.favorite?'selected':'')} onClick={()=>favorite(t)} title="Favorite"><Heart size={16} fill={t.favorite?'currentColor':'none'}/></button><button className="icon-btn" onClick={e=>menu(t,e.clientX,e.clientY)} title="Track options"><MoreHorizontal size={18}/></button></div>
    </div>)}
  </div>
}
export function LibraryView({page,store,query,play,favorite,menu,addFolder,newPlaylist,openPlaylist}:{page:string;store:Store;query:string;play:(id:number,ids?:number[])=>void;favorite:(t:Track)=>void;menu:(t:Track,x:number,y:number)=>void;addFolder:()=>void;newPlaylist:()=>void;openPlaylist:(id:number)=>void}) {
  const [sort,setSort]=useState('Added'),[grid,setGrid]=useState(false),[group,setGroup]=useState('');
  const filtered=useMemo(()=>{
    let ts=store.tracks.filter(t=>[t.title,t.artist,t.album,t.genre,t.path,t.lyrics].some(v=>v.toLowerCase().includes(query.toLowerCase())));
    if(page==='Favorites')ts=ts.filter(t=>t.favorite);
    if(page==='Recently Played'){const ids=[...new Set(store.history.map(h=>h.trackId))];ts=ids.map(id=>ts.find(t=>t.id===id)).filter((t):t is Track=>!!t)}
    if(group)ts=ts.filter(t=>[t.album,t.artist,t.genre].includes(group));
    if(sort==='Title')ts.sort((a,b)=>a.title.localeCompare(b.title));if(sort==='Artist')ts.sort((a,b)=>a.artist.localeCompare(b.artist));return ts;
  },[store,query,page,sort,group]);
  const field=page==='Albums'?'album':page==='Artists'?'artist':page==='Genres'?'genre':null;
  const groups=field?[...new Set(filtered.map(t=>t[field]).filter(Boolean))].sort():[];
  const groupPage=!!field&&!group;
  return <div className="content-view"><div className="view-heading"><div className="overline">LOCAL COLLECTION</div><h1>{group||page}</h1><p>{query?`Results for “${query}”`:group?'Collection details':`${groupPage?groups.length:filtered.length} ${groupPage?'collections':'tracks'} in your library`}</p></div>
    <div className="view-tools"><button className="primary" disabled={!filtered.length} onClick={()=>play(filtered[0].id,filtered.map(t=>t.id))}><Play size={16} fill="currentColor"/> Play all</button>
      <button className="secondary" disabled={!filtered.length} onClick={()=>play([...filtered].sort(()=>Math.random()-.5)[0].id,filtered.map(t=>t.id))}><Shuffle size={16}/> Shuffle</button>
      <div className="tool-spacer"/><label className="sort-control"><ArrowDownWideNarrow size={16}/><select value={sort} onChange={e=>setSort(e.target.value)}><option>Added</option><option>Title</option><option>Artist</option></select></label>
      <button className="icon-btn" onClick={()=>setGrid(!grid)} title="Switch view">{grid?<List size={19}/>:<Grid2X2 size={19}/>}</button></div>
    {groupPage?<div className="album-grid">{groups.map(g=><button className="track-card" key={g} onClick={()=>setGroup(g)}><Artwork track={filtered.find(t=>t[field!]===g)}/><strong>{g}</strong><small>{filtered.filter(t=>t[field!]===g).length} tracks</small></button>)}</div>:
      grid?<div className="album-grid">{filtered.map(t=><button className="track-card" key={t.id} onClick={()=>play(t.id,filtered.map(x=>x.id))}><Artwork track={t}/><strong>{t.title}</strong><small>{t.artist}</small></button>)}</div>:<TrackList tracks={filtered} play={play} favorite={favorite} menu={menu}/>}
    {!filtered.length&&<div className="large-empty"><div className="empty-icon">{query?<Search size={25}/>:<AudioLines size={25}/>}</div><h3>{query?'No matching tracks':'Your collection is empty'}</h3><p>{query?'Try another title, artist or album.':'Add a music folder to index your local files.'}</p>{!query&&<button className="primary" onClick={addFolder}><FolderPlus size={17}/> Add music folder</button>}</div>}
    {group&&<button className="text-link" onClick={()=>setGroup('')}>← Back to collections</button>}
  </div>
}
