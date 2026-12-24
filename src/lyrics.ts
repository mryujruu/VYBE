export interface LyricLine {time:number|null; text:string}
export function parseLyrics(text:string):LyricLine[] {
  const out:LyricLine[]=[];
  for (const line of text.split(/\r?\n/)) {
    const tags=[...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if(tags.length) for(const t of tags) out.push({time:Number(t[1])*60+Number(t[2])+Number('0.'+(t[3]||'0')),text:line.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g,'').trim()});
    else if(line.trim()&&!/^\[[a-z]+:/i.test(line)) out.push({time:null,text:line.trim()});
  }
  return out.sort((a,b)=>a.time!==null&&b.time!==null?a.time-b.time:0);
}
