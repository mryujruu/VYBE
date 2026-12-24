export interface Track { id:number; path:string; root:string; title:string; artist:string; album:string; albumArtist:string; genre:string; year:number|null; trackNo:number|null; discNo:number|null; composer:string; lyrics:string; artwork:string; duration:number; replayGain:number|null; missing:number; favorite:number; added:number; mood:string }
export interface Playlist {id:number; name:string; description:string; color:string; created:number; trackIds:number[]}
export interface History {id:number; trackId:number; played:number; seconds:number}
export interface Store {tracks:Track[]; playlists:Playlist[]; roots:string[]; history:History[]; settings:Record<string,unknown>}
export interface Theme {name:string; bg:string; panel:string; sidebar:string; card:string; accent:string; text:string; muted:string; border:string; radius:number; blur:number; spacing:number}
export interface Preferences {theme:Theme; mode:'dark'|'light'|'system'; font:string; headingFont:string; fontSize:number; weight:number; letterSpacing:number; lineHeight:number; motion:number; reducedMotion:boolean; sidebarWidth:number; playerHeight:number; density:number; collapsed:boolean; nav:string[]; hidden:string[]; homeSections:string[]; presets:Theme[]; eq:number[]; preamp:number; balance:number; crossfade:number; speed:number; volume:number; visualizer:string; sensitivity:number; artworkStyle:string}
export interface PlayerSnapshot {id:number|null; playing:boolean; time:number; duration:number; queue:number[]; volume:number}
export interface Track {copyright?:string; trackTheme?:Theme|null}
export interface Preferences {networkMode:'offline'|'online'; spotifyClientId:string}
export interface Bridge {call<T=unknown>(op:string,arg?:unknown):Promise<T>; onChanged(fn:()=>void):()=>void; onScan(fn:(p:{root:string;count:number;changed:number;errors:number}|null)=>void):()=>void; onAction(fn:(a:{action:string;id?:number})=>void):()=>void; onPlayer(fn:(p:PlayerSnapshot)=>void):()=>void}
declare global { interface Window {vybe:Bridge} }
export const emptyStore:Store = {tracks:[],playlists:[],roots:[],history:[],settings:{}};
export const NAV = ['Home','Discover','Your Library','Recently Played','Songs','Albums','Artists','Genres','Favorites','Playlists','Folders','Listening Statistics','Equalizer','Visualizers','Lyrics & Themes','Spotify','Install','Settings'];
export const HOME = ['Continue listening','Recently added','Favorites','Recommended'];
export const formatTime = (s:number) => {s=Number.isFinite(s)?Math.max(0,Math.floor(s)):0;return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
export const artUrl = (t?:Track) => t?.artwork ? 'vybe://app/art/'+t.id : undefined;
