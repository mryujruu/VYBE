import type { Preferences, Track } from './types';

type Callbacks = {time:(time:number,duration:number)=>void; playing:(playing:boolean)=>void; ended:()=>void; nearEnd:()=>void; error:(message:string)=>void; session:(id:number,seconds:number)=>void};
type Deck = {audio:HTMLAudioElement; source:MediaElementAudioSourceNode; gain:GainNode; id:number|null};
export const frequencies=[31,62,125,250,500,1000,2000,4000,8000,16000];

/** Two media decks share one real-time DSP graph. Media is streamed from the local library. */
export class AudioEngine {
  readonly context:AudioContext;
  readonly analyser:AnalyserNode;
  private decks:Deck[];
  private filters:BiquadFilterNode[];
  private preamp:GainNode;
  private pan:StereoPannerNode;
  private master:GainNode;
  private active=0;
  private started=0;
  private seconds=0;
  private nearSent=false;
  private fade=0;
  private timers:ReturnType<typeof setTimeout>[]=[];
  constructor(private cb:Callbacks) {
    this.context=new AudioContext();
    this.preamp=this.context.createGain();
    this.filters=frequencies.map(f=>{const n=this.context.createBiquadFilter();n.type='peaking';n.frequency.value=f;n.Q.value=1.15;return n});
    this.pan=this.context.createStereoPanner();this.master=this.context.createGain();this.analyser=this.context.createAnalyser();
    this.analyser.fftSize=2048;this.analyser.smoothingTimeConstant=.8;
    let node:AudioNode=this.preamp;
    for(const filter of this.filters){node.connect(filter);node=filter}
    node.connect(this.pan);this.pan.connect(this.master);this.master.connect(this.analyser);this.analyser.connect(this.context.destination);
    this.decks=[0,1].map(i=>{
      const audio=new Audio();audio.crossOrigin='anonymous';audio.preload='auto';
      const source=this.context.createMediaElementSource(audio),gain=this.context.createGain();
      source.connect(gain);gain.connect(this.preamp);gain.gain.value=i===0?1:0;
      audio.addEventListener('timeupdate',()=>{
        if(this.active!==i)return;
        const duration=Number.isFinite(audio.duration)?audio.duration:0;
        this.cb.time(audio.currentTime,duration);
        if(this.fade>0 && !audio.paused && duration>this.fade+1 && duration-audio.currentTime<=this.fade && !this.nearSent) {this.nearSent=true;this.cb.nearEnd()}
      });
      audio.addEventListener('play',()=>{if(this.active===i){this.started=performance.now();this.cb.playing(true)}});
      audio.addEventListener('pause',()=>{if(this.active===i){this.accumulate();this.cb.playing(false)}});
      audio.addEventListener('ended',()=>{if(this.active===i){this.flush();this.cb.ended()}});
      audio.addEventListener('error',()=>{if(this.active===i && audio.src)this.cb.error('This audio format could not be played. Try another track or check the file.')});
      return {audio,source,gain,id:null};
    });
  }
  private accumulate(){if(this.started){this.seconds+=(performance.now()-this.started)/1000;this.started=0}}
  private flush(){this.accumulate();const id=this.decks[this.active].id;if(id!==null && this.seconds>=1)this.cb.session(id,this.seconds);this.seconds=0}
  configure(p:Preferences) {
    this.master.gain.setTargetAtTime(Math.max(0,Math.min(1,p.volume)),this.context.currentTime,.025);
    this.preamp.gain.setTargetAtTime(10**(p.preamp/20),this.context.currentTime,.025);
    this.pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,p.balance)),this.context.currentTime,.025);
    this.filters.forEach((f,i)=>f.gain.setTargetAtTime(p.eq[i]||0,this.context.currentTime,.025));
    this.fade=Math.max(0,Math.min(12,p.crossfade));
    for(const d of this.decks)d.audio.playbackRate=Math.max(.5,Math.min(2,p.speed));
  }
  prepare(track:Track,offset=0) {
    const d=this.decks[this.active];d.id=track.id;d.audio.src='vybe://app/media/'+track.id;
    d.audio.addEventListener('loadedmetadata',()=>{d.audio.currentTime=Math.min(offset,d.audio.duration||offset);this.cb.time(d.audio.currentTime,d.audio.duration||track.duration)},{once:true});
    d.audio.load();
  }
  async playTrack(track:Track, fade=false, offset=0) {
    const old=this.decks[this.active];
    this.flush();this.timers.forEach(clearTimeout);this.timers=[];
    const nextIndex=1-this.active, next=this.decks[nextIndex];
    const smooth=fade && this.fade>0 && !old.audio.paused && old.id!==null;
    if(!smooth){old.audio.pause();old.gain.gain.cancelScheduledValues(this.context.currentTime);old.gain.gain.value=0}
    next.audio.pause();
    if(next.id!==track.id){next.id=track.id;next.audio.src='vybe://app/media/'+track.id;next.audio.load()}
    this.active=nextIndex;this.nearSent=false;
    if(offset>0) {
      const seek=()=>{next.audio.currentTime=Math.min(offset,Number.isFinite(next.audio.duration)?next.audio.duration:offset)};
      if(next.audio.readyState>=1)seek();else next.audio.addEventListener('loadedmetadata',seek,{once:true});
    } else if(next.audio.readyState>=1) next.audio.currentTime=0;
    const now=this.context.currentTime;
    next.gain.gain.cancelScheduledValues(now);next.gain.gain.setValueAtTime(smooth?0:1,now);
    if(smooth){
      next.gain.gain.linearRampToValueAtTime(1,now+this.fade);
      old.gain.gain.cancelScheduledValues(now);old.gain.gain.setValueAtTime(1,now);old.gain.gain.linearRampToValueAtTime(0,now+this.fade);
      this.timers.push(setTimeout(()=>{old.audio.pause();old.gain.gain.value=0},this.fade*1000+80));
    } else next.gain.gain.value=1;
    this.cb.time(offset,track.duration);
    try {await this.context.resume();await next.audio.play()} catch(e){this.cb.playing(false);this.cb.error(e instanceof Error?e.message:'Playback failed')}
  }
  preload(track?:Track) {
    const d=this.decks[1-this.active];
    if(!track || d.id===track.id || this.timers.length && !d.audio.paused)return;
    d.audio.pause();d.id=track.id;d.audio.src='vybe://app/media/'+track.id;d.audio.load();
  }
  async toggle() {
    const d=this.decks[this.active];if(d.id===null)return;
    if(d.audio.paused){try{await this.context.resume();await d.audio.play()}catch(e){this.cb.error(String(e))}}
    else {for(const deck of this.decks)deck.audio.pause()}
  }
  seek(time:number){const a=this.decks[this.active].audio;if(Number.isFinite(a.duration))a.currentTime=Math.max(0,Math.min(time,a.duration));this.nearSent=false}
  async output(deviceId:string){const ctx=this.context as AudioContext & {setSinkId?:(id:string)=>Promise<void>};if(!ctx.setSinkId)throw Error('Output selection is unavailable');await ctx.setSinkId(deviceId)}
  dispose(){this.flush();this.timers.forEach(clearTimeout);for(const d of this.decks){d.audio.pause();d.audio.removeAttribute('src');d.audio.load();d.source.disconnect()}void this.context.close()}
}
