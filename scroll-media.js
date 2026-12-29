// Load a seekable copy even when the host only serves complete MP4 responses.
// The small, independently decodable sheets are sampled from the same films.
class ScrollFilm {
 constructor(video, render) {
  this.video = video;
  this.render = render;
  this.canvas = document.createElement('canvas');
  this.canvas.className = 'scrub-frame';
  this.canvas.setAttribute('aria-hidden','true');
  this.canvas.hidden = true;
  video.after(this.canvas);
  this.sheets = new Map();
  this.target = 0;
  this.frameTime = 0;
  video.addEventListener('loadedmetadata', () => this.seekVideo());
  video.addEventListener('loadeddata', () => this.onFrame());
  video.addEventListener('seeked', () => this.onFrame());
  video.addEventListener('error', () => {
   if (!this.name || !video.getAttribute('src')) return;
   this.failed = true;
   this.showSample();
  });
 }
 get surface(){ return this.canvas.hidden ? this.video : this.canvas; }
 open(name, desktopFile, seconds) {
  if (name === this.name) return;
  this.abort?.abort();
  this.abort = new AbortController();
  clearTimeout(this.timer);this.timer=0;
  this.sheets.clear();
  this.name = name;
  this.seconds = seconds;
  this.lastSample = Math.max(0,Math.round(seconds*8)-1);
  this.failed = false;
  this.ready = false;
  this.canvas.hidden = true;
  this.frameTime = 0;
  const v = this.video;
  if(v.hasAttribute('src')) { v.removeAttribute('src'); v.load(); }
  if(this.objectURL) URL.revokeObjectURL(this.objectURL);
  this.objectURL = null;
  const compact = matchMedia('(pointer:coarse), (max-width: 820px)').matches;
  const src = compact ? 'motion/' + name + '.mp4' : desktopFile;
  const signal = this.abort.signal;
  const attach = url => {
   if(signal.aborted) return;
   v.muted = true;
   v.preload = 'auto';
   v.src = url;
   v.load();
  };
  if(location.protocol === 'file:') return attach(src);
  fetch(src,{signal}).then(response => {
   if(!response.ok) throw new Error('Film unavailable');
   return response.blob();
  }).then(data=>{
   if(signal.aborted) return;
   this.objectURL = URL.createObjectURL(data.type === 'video/mp4' ? data : data.slice(0,data.size,'video/mp4'));
   attach(this.objectURL);
  }).catch(()=>{if(!signal.aborted)attach(src)});
 }
 set(seconds) {
  if (!this.name) return;
  this.target = Math.max(0, Math.min(this.seconds, seconds));
  if(!this.seekVideo()) {
   if(this.failed || this.video.readyState<2 || !this.canvas.hidden) this.showSample();
   else if(!this.timer) this.timer=setTimeout(()=>{this.timer=0;this.showSample()},130);
  }
 }
 seekVideo(){
  const v=this.video;
  if(this.failed || !v.readyState || !Number.isFinite(v.duration) || v.seeking) return false;
  const target=Math.max(0, Math.min(v.duration-.045, this.target));
  if(Math.abs(v.currentTime-target)>.021) {
   try{v.currentTime=target}catch{this.failed=true}
   return false;
  }
  if(v.readyState<2)return false;
  clearTimeout(this.timer);this.timer=0;
  const changed=!this.ready || !this.canvas.hidden || this.frameTime!==v.currentTime;
  this.canvas.hidden=true;
  this.frameTime=v.currentTime;
  this.ready=true;
  if(changed) this.render(this.frameTime);
  return true;
 }
 onFrame(){
  if(!this.name || this.video.seeking)return;
  // A non-seekable player can report success at zero. Never loop on it.
  if(this.video.readyState>=2 && this.target>.09 && this.video.currentTime===0 &&
     (!this.video.seekable.length || this.video.seekable.end(0)<.01)){
   this.showSample(); return;
  }
  this.seekVideo();
 }
 showSample(){
  if(!this.name) return;
  const index=Math.max(0,Math.min(Math.round(this.target*8),this.lastSample));
  const group=Math.floor(index/4);
  const old=this.sheets.get(group);
  if(!old) {
   const img=new Image();
   const film=this.name;
   this.sheets.set(group,img);
   if(this.sheets.size>5)this.sheets.delete(this.sheets.keys().next().value);
   img.onload=()=>{
    if(film===this.name && this.sheets.get(group)===img && Math.floor(Math.min(Math.round(this.target*8),this.lastSample)/4)===group && !this.seekVideo()) this.showSample();
   };
   img.onerror=()=>{if(this.sheets.get(group)===img)this.sheets.delete(group)};
   img.src='motion/'+film+'-'+String(group).padStart(2,'0')+'.webp';
   return;
  }
  if(!old.complete || !old.naturalWidth)return;
  const w=old.naturalWidth/2,h=old.naturalHeight/2,c=this.canvas;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  c.getContext('2d',{alpha:false}).drawImage(old,index%2*w,(index%4>>1)*h,w,h,0,0,w,h);
  c.hidden=false;
  this.ready=true;
  this.frameTime=index===this.lastSample && this.target>=this.seconds-.05 ? this.seconds : index/8;
  this.render(this.frameTime);
 }
}
