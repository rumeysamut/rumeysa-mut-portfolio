/* A painted square has five cuts on each axis. Only the connecting stems stretch.
   Keep the four corners and the small central leaves at the same scale. */
(() => {
  const selector = '.works-card,.archive-art,.archive-frame-inner,.painted-media,.ludi-board,.ludi-dialog,.ludi-step-art.is-map,.ig-card,.gallery-detail-media figure';
  const root = document.documentElement;
  const main = document.querySelector('main');
  const paints = new Map();
  const active = new Map();
  const cuts = [0,414,520,734,840,1254];

  // Light catches only some of the raised leaf tips. The long stems stay painted.
  const metal = new Image();
  let highlights;
  function leafLight(){
    if (highlights) return highlights;
    if (!metal.complete || !metal.naturalWidth) return null;
    highlights = document.createElement('canvas');
    highlights.width=highlights.height=1254;
    const brush=highlights.getContext('2d');
    for(const [x,y,w,h,angle] of [
      [47,72,48,14,-.79],[111,43,33,12,-.9],[118,126,25,11,-.75],
      [262,42,39,13,-.39],[50,238,34,11,1.08],[622,67,23,11,-.76],
      [1000,54,30,10,.5],[1148,51,44,12,.84],[1193,120,31,9,-.85],
      [1202,256,40,9,-.87],[64,599,28,10,-1.3],[1174,633,19,10,.36],
      [64,948,39,13,.83],[49,1113,42,10,-.58],[118,1160,28,11,-.97],
      [157,1199,27,9,-.71],[270,1165,37,11,.81],[623,1153,25,10,-1.1],
      [956,1186,39,12,-.83],[1126,1114,35,15,-.92],[1180,1139,40,10,-.72],
      [1193,933,48,12,-.98]
    ]) {
      brush.save();
      brush.translate(x,y);
      brush.rotate(angle);
      brush.scale(w*1.35,h*1.35);
      const light=brush.createRadialGradient(0,0,0,0,0,1);
      light.addColorStop(0,'rgba(255,255,255,1)');
      light.addColorStop(.52,'rgba(255,255,255,.87)');
      light.addColorStop(1,'rgba(255,255,255,0)');
      brush.fillStyle=light;
      brush.fillRect(-1,-1,2,2);
      brush.restore();
    }
    brush.globalCompositeOperation='source-in';
    brush.drawImage(metal,0,0);
    return highlights;
  }

  function artwork() {
    const tone = root.dataset.theme === 'light' ? 'ivory' : 'wine';
    if(!metal.getAttribute('src')){
      metal.onload = repaint;
      metal.src = 'library-figures/gilded-impasto.png';
    }
    if (!paints.has(tone)) {
      const image = new Image();
      image.decoding = 'async';
      image.onload = repaint;
      image.src = 'library-figures/impasto-' + tone + '.png';
      paints.set(tone, image);
    }
    return paints.get(tone);
  }

  function positions(length, ratio, edge) {
    const corner = Math.round(414*ratio);
    const mid = Math.round(107*ratio);
    return [edge, edge+corner, Math.round(length/2)-mid,
            Math.round(length/2)+mid, length-edge-corner, length-edge];
  }

  function draw(frame) {
    const layer = active.get(frame);
    if (!layer) return;
    const w = frame.clientWidth, h = frame.clientHeight;
    if (w < 24 || h < 24) return;
    const image = artwork();
    if (!image.complete || !image.naturalWidth) return;
    const room = frame.matches('.works-card,.archive-art,.ig-card') ?
      Math.round(Math.min(w*.075,h*.075,26)) : frame.matches('.gallery-detail-media figure') ?
      Math.round(Math.min(w*.06,h*.06,28)) : Math.max(16, parseFloat(getComputedStyle(frame).paddingLeft));
    const density = Math.min(3, Math.max(2,window.devicePixelRatio || 1), 1750/Math.max(w,h));
    const W = Math.round(w*density), H = Math.round(h*density);
    const edge = Math.max(2,Math.round(room*density*.085));
    const ratio = Math.min((room*density-edge)/148,(Math.min(W,H)-2*edge)/1090);
    if (ratio<=0) return;
    const highlights = leafLight();
    const key = [image.src,W,H,room,!!highlights].join('|');
    if (key===layer.key) return;
    layer.key=key;
    layer.width = W;
    layer.height = H;
    const x = positions(W,ratio,edge), y = positions(H,ratio,edge);
    const ctx = layer.getContext('2d');
    ctx.imageSmoothingQuality='high';
    for (let j=0;j<5;j++) {
      for (let i=0;i<5;i++) {
        if(i!==0 && i!==4 && j!==0 && j!==4) continue;
        const region = [cuts[i],cuts[j],cuts[i+1]-cuts[i],cuts[j+1]-cuts[j],x[i],y[j],x[i+1]-x[i],y[j+1]-y[j]];
        ctx.drawImage(image,...region);
        if(highlights && !(i%2 || j%2)){
          ctx.globalCompositeOperation='source-atop';
          ctx.drawImage(highlights,...region);
          ctx.globalCompositeOperation='source-over';
        }
      }
    }
    if(frame.matches('.works-card,.archive-art')) frame.style.setProperty('--reveal',room+'px');
    if(!layer.parentElement) frame.appendChild(layer);
    frame.classList.add('in-relief');
  }

  function repaint(){ for(const frame of active.keys()) draw(frame) }
  const size = new ResizeObserver(entries=>entries.forEach(entry=>draw(entry.target)));
  function attach(el) {
    if (active.has(el)) return;
    const layer = document.createElement('canvas');
    layer.className='paint-relief';
    layer.setAttribute('aria-hidden','true');
    active.set(el,layer);
    size.observe(el);
  }
  function bind(node){
    if(node.nodeType!==1 || node.matches('canvas')) return;
    if(node.matches(selector))attach(node);
    node.querySelectorAll(selector).forEach(attach);
  }
  new MutationObserver(changes=>{
    for(const frame of active.keys()) if(!frame.isConnected){
      size.unobserve(frame);
      active.delete(frame);
    }
    for (const change of changes) change.addedNodes.forEach(bind);
  }).observe(main,{childList:true,subtree:true});
  new MutationObserver(repaint).observe(root,{attributes:true,attributeFilter:['data-theme']});
  bind(main);
})();
