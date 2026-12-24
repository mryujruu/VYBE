import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
const size=256, raw=Buffer.alloc((size*4+1)*size);
const poly=[[32,65],[70,65],[128,162],[185,65],[224,65],[143,199],[133,209],[120,209],[109,199]];
function inside(x,y,points){let c=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*(size*4+1)+1+x*4,dx=Math.max(44-x,0,x-211),dy=Math.max(44-y,0,y-211);
  const alpha=dx*dx+dy*dy<=44*44?255:0;
  const v=inside(x,y,poly)||inside(x,y,[[101,65],[116,65],[128,86],[140,65],[155,65],[128,112]]);
  const t=(x+y)/(size*2);raw[i]=v?245:Math.round(155-80*t);raw[i+1]=v?240:Math.round(135-75*t);raw[i+2]=v?255:Math.round(255-65*t);raw[i+3]=alpha;
}
const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function chunk(type,data){const tag=Buffer.from(type),all=Buffer.concat([tag,data]);let crc=0xffffffff;for(const b of all)crc=table[(crc^b)&255]^(crc>>>8);const n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([n,all,c])}
const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
mkdirSync('build',{recursive:true});writeFileSync('electron/icon.png',png);writeFileSync('build/icon.png',png);
const header=Buffer.alloc(22);header.writeUInt16LE(1,2);header.writeUInt16LE(1,4);header[6]=0;header[7]=0;header.writeUInt16LE(1,10);header.writeUInt16LE(32,12);header.writeUInt32LE(png.length,14);header.writeUInt32LE(22,18);
writeFileSync('build/icon.ico',Buffer.concat([header,png]));
