import { HOME, NAV, type Theme, type Preferences } from './types';
const midnight:Theme = {name:'Midnight',bg:'#111119',panel:'#191923',sidebar:'#15151e',card:'#20202d',accent:'#ad99ff',text:'#f3f0fa',muted:'#a29eb5',border:'#30303f',radius:16,blur:16,spacing:16};
const base:Theme = {name:'Graphite',bg:'#151817',panel:'#1b1f1d',sidebar:'#181b19',card:'#232825',accent:'#a4dfb8',text:'#e9eee9',muted:'#a3ada5',border:'#303731',radius:10,blur:8,spacing:16};
const variants:Record<string,Partial<Theme>> = {
  'OLED Black':{bg:'#000000',panel:'#090909',sidebar:'#050505',card:'#151515',accent:'#b9a2ff',border:'#262626'},
  AMOLED:{bg:'#000000',panel:'#080910',sidebar:'#03040b',card:'#111329',accent:'#53ddf5',border:'#252943'},
  'Spotify-inspired':{bg:'#101612',panel:'#18221b',sidebar:'#121a14',card:'#213126',accent:'#58db86',border:'#304637'},
  'Purple Haze':{bg:'#1c102b',panel:'#29163c',sidebar:'#20112f',card:'#39204d',accent:'#d394ff',border:'#4c2d60'},
  Aurora:{bg:'#101b20',panel:'#152b32',sidebar:'#102027',card:'#203941',accent:'#60e8c5',border:'#304b53'},
  Cyberpunk:{bg:'#181626',panel:'#221d33',sidebar:'#1a1729',card:'#30243b',accent:'#f8df4d',border:'#493455'},
  'Neon Nights':{bg:'#160e24',panel:'#251638',sidebar:'#1d102e',card:'#351c48',accent:'#ff70d2',border:'#4e2966'},
  Monochrome:{bg:'#151515',panel:'#202020',sidebar:'#191919',card:'#2a2a2a',accent:'#d6d6d6',border:'#393939'},
  'Minimal Light':{bg:'#f3f2f8',panel:'#ffffff',sidebar:'#e9e7f1',card:'#e5e2f0',accent:'#6145bb',text:'#211b32',muted:'#625a76',border:'#d1cbdf'},
  Glass:{bg:'#152035',panel:'#24344a',sidebar:'#19283c',card:'#30455c',accent:'#99caff',border:'#415673'},
  'Frutiger Aero':{bg:'#102735',panel:'#173a4b',sidebar:'#15313d',card:'#215367',accent:'#8df6bf',border:'#32647a'},
  'Retro Wave':{bg:'#26152d',panel:'#351d3c',sidebar:'#2a1832',card:'#492649',accent:'#ff95b4',border:'#603753'},
  'Liquid Glass':{bg:'#172036',panel:'#26334b',sidebar:'#1c2940',card:'#34445e',accent:'#b4c8ff',border:'#455777'},
  'Deep Ocean':{bg:'#0b1928',panel:'#10283b',sidebar:'#0d2030',card:'#19364d',accent:'#58baff',border:'#29485f'},
  Crimson:{bg:'#240f19',panel:'#321521',sidebar:'#29121d',card:'#451e2c',accent:'#ff7195',border:'#5a2a3b'},
  Forest:{bg:'#101d18',panel:'#182c22',sidebar:'#13231b',card:'#243b2d',accent:'#90dba0',border:'#344d3c'},
  'Lavender Dream':{bg:'#211b30',panel:'#302641',sidebar:'#271e37',card:'#403251',accent:'#d5b4ff',border:'#504160'}
};
export const themes:Theme[] = [base,midnight,...Object.entries(variants).map(([name,v])=>({...midnight,...v,name}))];
export const defaults:Preferences = {theme:base,mode:'dark',font:'Segoe UI',headingFont:'Segoe UI',fontSize:14,weight:400,letterSpacing:0,lineHeight:1.45,motion:220,reducedMotion:false,sidebarWidth:232,playerHeight:88,density:16,collapsed:false,nav:NAV,hidden:[],homeSections:HOME,presets:[],eq:Array(10).fill(0),preamp:0,balance:0,crossfade:0,speed:1,volume:0.75,visualizer:'Spectrum',sensitivity:1,artworkStyle:'Standard',networkMode:'offline',spotifyClientId:''};
export function readPreferences(raw:unknown):Preferences {
  if (!raw || typeof raw!=='object') return structuredClone(defaults);
  const p={...structuredClone(defaults),...raw} as Preferences;
  p.theme=validTheme(p.theme) ? p.theme : base;
  if(Object.keys(midnight).every(k=>p.theme[k as keyof Theme]===midnight[k as keyof Theme]))p.theme=base;
  if(Array.isArray(p.nav)){
    const existing=p.nav.filter(n=>NAV.includes(n)),missing=NAV.filter(n=>!existing.includes(n));
    const settings=existing.indexOf('Settings');
    if(settings>=0)existing.splice(settings,0,...missing);else existing.push(...missing);
    if(existing.slice(-4).join('|')==='Settings|Lyrics & Themes|Spotify|Install'){
      existing.splice(existing.length-4,1);existing.push('Settings');
    }
    p.nav=existing;
  } else p.nav=NAV;
  p.eq=Array.isArray(p.eq)&&p.eq.length===10?p.eq.map(n=>Math.max(-12,Math.min(12,Number(n)||0))):Array(10).fill(0);
  return p;
}
export function validTheme(t:unknown):t is Theme {
  if(!t||typeof t!=='object') return false;
  const x=t as Record<string,unknown>;
  return typeof x.name==='string' && ['bg','panel','sidebar','card','accent','text','muted','border'].every(k=>typeof x[k]==='string'&&/^#[0-9a-f]{6}$/i.test(x[k] as string)) && ['radius','blur','spacing'].every(k=>typeof x[k]==='number'&&Number.isFinite(x[k])&&Number(x[k])>=0&&Number(x[k])<=48);
}
