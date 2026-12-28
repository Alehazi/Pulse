const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = $('#hero'), art = $('.art'), canvas = $('.wave');
const ctx = canvas.getContext('2d');
let width, height, frame, start = 0, time = 0, visible = true;
const mesh = $('.mesh');
const spot = {x:0,y:0,tx:0,ty:0,inside:false,light:0};
let gridFrame=0, previous=0;
// Redraw only the patch around the pointer. The outer dots stay on a fixed lattice.
const dots = mesh.getContext('2d');
const radius = 208, pitch = 23; // Match the resting tile in #hero.
const side = 2*radius;
let pixelRatio = 1;
function drawDots() {
  const left = Math.round(spot.x)-radius, top = Math.round(spot.y)-radius;
  mesh.style.transform = 'translate3d('+left+'px,'+top+'px,0)';
  dots.clearRect(0,0,mesh.width,mesh.height);
  dots.fillStyle = '#fff';
  const bend = !motion.matches;
  const x0 = Math.ceil(left/pitch)*pitch, y0 = Math.ceil(top/pitch)*pitch;
  for (let y=y0; y<top+side; y+=pitch) {
    for (let x=x0; x<left+side; x+=pitch) {
      const dx=x-spot.x, dy=y-spot.y;
      const d2=dx*dx+dy*dy;
      if (d2 >= radius*radius) continue;
      const fade = (1-d2/(radius*radius))**2;
      const focus = Math.exp(-d2/4200);
      const core = Math.exp(-d2/190);
      // A shallow outward bow opens space for the bright central diamond.
      const offset = bend ? .31*focus : 0;
      const size = 1.8 + 2.5*focus + 3.4*core;
      const angle = bend ? Math.PI*.25*focus : 0;
      const c = pixelRatio*Math.cos(angle), s = pixelRatio*Math.sin(angle);
      dots.globalAlpha = fade*(.22+.52*focus+.26*core);
      dots.setTransform(c,s,-s,c,(x-left+dx*offset)*pixelRatio,(y-top+dy*offset)*pixelRatio);
      dots.fillRect(-size/2,-size/2,size,size);
    }
  }
  dots.resetTransform();
}
function follow(stamp) {
  const dt = Math.min(80,stamp-previous);
  const k = motion.matches ? 1 : 1-Math.exp(-dt/29);
  previous = stamp;
  spot.x += (spot.tx-spot.x)*k;
  spot.y += (spot.ty-spot.y)*k;
  drawDots();
  gridFrame = Math.abs(spot.tx-spot.x)+Math.abs(spot.ty-spot.y)>.2 ? requestAnimationFrame(follow) : 0;
}
function clearHover() {
  cancelAnimationFrame(gridFrame);
  gridFrame = 0;
  spot.inside = false;
  mesh.classList.remove('lit','under-copy');
  art.removeAttribute('style');
}
function size() {
  width = hero.clientWidth;
  height = hero.clientHeight;
  const resolution = Math.min(2, devicePixelRatio);
  mesh.style.width = mesh.style.height = side+'px';
  mesh.width = mesh.height = Math.round(side*resolution);
  pixelRatio = mesh.width/side;
  if (spot.inside) drawDots();
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  ctx.setTransform(resolution,0,0,resolution,0,0);
  draw();
}
// Project a folded ribbon of luminous dots through the cursor.
function draw() {
  const mobile = innerWidth <= 800;
  const cy = mobile ? art.offsetHeight * .52 : height * .52;
  const h = Math.min(mobile ? 99 : 218, width * .26);
  const left = mobile ? 0 : width * .285;
  const step = Math.max(6, (width-left)/155);
  const t = time * .00055;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle = '#fff';
  for(let x = left; x < width; x += step) {
    const u = (x-left)/(width-left);
    const fade = mobile ? .83 : Math.max(0, Math.min(1,(u-.14)*3.45))**2;
    const a = u * 7.1 + .48*Math.sin(t);
    const b = u * 4.9 - .4*Math.cos(t);
    for(let j=0; j<49; j++) {
      const v = j/48;
      const y = cy + h * (.53*Math.sin(a+v*2.7-2.55) + .26*Math.sin(b-v*3+.4*t) + (v-.5)*1.63);
      const light = .13 + .68 * Math.pow(.5 + .5*Math.sin(1.5*a+v*5-t*1.8),3);
      const s = (.92 + light * 1.35) * (.8+v*.35);
      ctx.globalAlpha = light*fade*(.22+.78*Math.sin(Math.PI*v));
      // Dim the wave under the pointer so its finer dots give way to the squares.
      const dx = x-spot.x, dy = y-spot.y;
      const influence = spot.light * Math.max(0,1-(dx*dx+dy*dy)/26000)**2;
      ctx.globalAlpha *= 1-influence*.93;
      ctx.fillRect(x+v*4, y-influence*8, s, s);
    }
  }
  ctx.globalAlpha = 1;
}
function tick(now) {
  if(!start) start = now;
  const dt = now-start;
  if(dt>=32) {
    spot.light += (Number(spot.inside)-spot.light)*(1-Math.exp(-dt/100));
    time += Math.min(dt,80);
    start = now;
    draw();
  }
  frame = requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame);
  start = 0;
  const stop = motion.matches || !visible || document.hidden;
  hero.classList.toggle('paused',stop);
  if(stop) {
    if (!visible || document.hidden) clearHover();
    if (motion.matches) art.removeAttribute("style");
    spot.light=0;
    draw();
  } else frame = requestAnimationFrame(tick);
}
new ResizeObserver(size).observe(hero);
new IntersectionObserver(([entry])=>{visible = entry.isIntersecting;sync()}).observe(hero);
document.addEventListener('visibilitychange',sync);
motion.addEventListener('change',()=>{sync();if(spot.inside)drawDots()});
function hover(e) {
  if(e.pointerType==='touch') return;
  mesh.classList.toggle('under-copy',!!e.target.closest('.intro p,.meta,.actions,.title'));
  const bounds=hero.getBoundingClientRect();
  spot.tx=e.clientX-bounds.left;
  spot.ty=e.clientY-bounds.top;
  if(!spot.inside) {
    spot.inside=true;
    spot.x=spot.tx;spot.y=spot.ty;
    follow(performance.now());
    mesh.classList.add('lit');
  } else if(!gridFrame) {
    previous=performance.now();
    gridFrame=requestAnimationFrame(follow);
  }
  if(motion.matches) return;
  const rect = art.getBoundingClientRect();
  art.style.setProperty('--ry',Math.max(-10,Math.min(10,20*((e.clientX-rect.x)/rect.width-.5)))+'deg');
  art.style.setProperty('--rx',-12*((e.clientY-rect.y)/rect.height-.5)+'deg');
}
hero.onpointerenter = hero.onpointermove = hover;
hero.onpointerleave = hero.onpointercancel = clearHover;
window.addEventListener('blur',clearHover);
size();sync();

// A second fold of the dotted wave behind the interactive preview.
// Paint only at layout changes and while the five-second demo runs.
const ribbon = $('.ribbon'), ribbonCtx = ribbon.getContext('2d');
let ribbonWidth, ribbonHeight;
function paintRibbon(phase=0) {
  const w=ribbonWidth,h=ribbonHeight,c=ribbonCtx;
  c.clearRect(0,0,w,h);
  c.fillStyle='#fff';
  for(let x=0;x<w;x+=7) {
    const u=x/w, theta=u*6.4+phase;
    for(let j=0;j<39;j++) {
      const v=j/38;
      const y=h*(.5+.17*Math.cos(theta+v*2.2-1.8)+.34*(v-.5)+.055*Math.sin(theta*1.6-v*2));
      const shine=(.5+.5*Math.sin(v*6+theta))**3;
      const r=.95+shine;
      c.globalAlpha=(.1+.5*shine)*Math.sin(Math.PI*v);
      c.fillRect(x,y,r,r);
    }
  }
}
new ResizeObserver(()=>{
  const ratio=Math.min(2,devicePixelRatio);
  ribbonWidth=ribbon.clientWidth;ribbonHeight=ribbon.clientHeight;
  ribbon.width=ribbonWidth*ratio;ribbon.height=ribbonHeight*ratio;
  ribbonCtx.setTransform(ratio,0,0,ratio,0,0);
  paintRibbon();
}).observe(ribbon);

const pace = $('#pace'), run = $('#run'), label = $('.reading span');
const panel = $('.panel'), statusLabel = $('.bar>span'), adjust = $('.adjust');
const marks=Array.from({length:49},(_,i)=>{
  const mark=document.createElement('i');
  if(i%12===0) mark.className='major';
  $('.ruler').append(mark);
  return mark;
});
const [lower,raise]=adjust.querySelectorAll('button');
lower.onclick=()=>{pace.stepDown();stop()};
raise.onclick=()=>{pace.stepUp();stop()};
let mode=0, timer, since;
function preview() {
  $('output').value = [pace.value,'∞','AFK'][mode];
  label.textContent = ['CPS','No CPS ceiling','Cursor wave'][mode];
  $('.track').hidden = mode!==0;
  $('.scope').hidden = mode===0;
  $('.scope div').style.transform = '';
  $('.scope .path').style.display=mode===2?'':'none';
  adjust.hidden=mode!==0;
  lower.disabled=pace.value==='1';
  raise.disabled=pace.value==='100';
  pace.setAttribute('aria-valuetext',pace.value+' clicks per second');
  marks.forEach((mark,i)=>mark.classList.toggle('filled', i/48<=(pace.value-1)/99));
  statusLabel.textContent='5s simulation';
}
function stop() {
  cancelAnimationFrame(timer);timer=null;
  panel.classList.remove('running');
  if(ribbonWidth) paintRibbon();
  run.setAttribute('aria-pressed','false');
  $('#run span').textContent = 'Start demo';
  $('#run use').setAttribute('href','#play');
  preview();
}
document.querySelectorAll('[data-mode]').forEach(button => {
  button.onclick = () => {
    mode = +button.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.mode===mode));
    $('.tabs').style.setProperty('--x',mode*100+'%');
    stop();
  };
});
pace.oninput=()=>timer?stop():resetResult();
function resetResult(){
  $('#run span').textContent='Start demo';
  preview();
}
preview();
run.onclick = () => {
  if(timer) {stop();return}
  adjust.hidden=true;
  label.textContent=mode===2?'Moving cursor':'Simulated clicks';
  panel.classList.add('running');
  run.setAttribute('aria-pressed','true');
  $('#run span').textContent = 'Stop demo';
  $('#run use').setAttribute('href','#stop');
  since = performance.now();
  let lastPaint=0;
  let lastTenth=-1;
  function update(now) {
    const t=Math.min(5,Math.max(0,(now-since)/1000));
    const tenth=Math.ceil((5-t)*10);
    if(tenth!==lastTenth) {
      lastTenth=tenth;
      statusLabel.textContent=t===5?'Demo complete':(tenth/10).toFixed(1)+'s left';
    }
    if(mode===2) {
      if(t===5) label.textContent='Wave complete';
      if(!motion.matches) $('.scope div').style.transform='translate('+Math.sin(t*Math.PI*.8)*96+'px,'+Math.sin(t*Math.PI*1.6)*20+'px)';
    } else {
      const count=Math.floor(t*(mode?1000:+pace.value));
      if($('output').value!==String(count)) $('output').value=count;
      if(mode && !motion.matches) $('.scope div').style.transform='scale('+(.85+.15*Math.cos(t*25))+')';
    }
    if(!motion.matches && (now-lastPaint>32 || t===5)) {
      paintRibbon(t*Math.PI*2/5);
      lastPaint=now;
    }
    if(t<5) {
      timer=requestAnimationFrame(update);
    } else {
      timer=null;
      panel.classList.remove('running');
      $('#run span').textContent='Replay demo';
      $('#run use').setAttribute('href','#play');
      run.setAttribute('aria-pressed','false');
    }
  }
  timer=requestAnimationFrame(update);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer)stop()});

// The download itself is a direct link and never depends on the metadata API.
fetch('https://api.github.com/repos/Alehazi/Pulse/releases/latest',{credentials:'omit'})
 .then(response=>response.ok?response.json():null)
 .then(release=>{
   const asset=release?.assets?.find(a=>a.name==='Pulse.exe');
   if(asset && /^v[0-9.]+$/.test(release.tag_name)) {
     $('.version span').textContent=release.tag_name;
     $('.meta span').textContent=Math.round(asset.size/1024)+' KiB';
   }
 }).catch(()=>{});

const viewer = $('dialog');
const views = Array.from(document.querySelectorAll('.gallery a'));
let activeView = 0;
function showView(index) {
  activeView = (index + views.length) % views.length;
  const current = views[activeView], shot = $('.viewer img');
  shot.src = current.href;
  shot.alt = current.querySelector('img').alt;
  $('.viewer strong').textContent = current.textContent;
  $('.viewer span').textContent = (activeView + 1) + ' / ' + views.length;
  if(!viewer.open) viewer.showModal();
  else if (!motion.matches) shot.animate([{opacity:.45},{opacity:1}],{duration:160});
}
if (typeof viewer.showModal === 'function') {
  views.forEach((link,index) => link.onclick = e => {
    if(e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    e.preventDefault();showView(index);
  });
  viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
  const [closeButton,back,forward] = viewer.querySelectorAll('button');
  closeButton.onclick = ()=>viewer.close();
  back.onclick = ()=>showView(activeView-1);
  forward.onclick = ()=>showView(activeView+1);
  viewer.onkeydown = e => {
    if(e.key==='ArrowLeft') back.click();
    if(e.key==='ArrowRight') forward.click();
  };
  let touchX;
  viewer.ontouchstart = e => {touchX=e.touches[0].clientX};
  viewer.ontouchend = e => {
    const delta = e.changedTouches[0].clientX - touchX;
    if(Math.abs(delta)>55 && !e.touches.length) showView(activeView+(delta<0?1:-1));
  };
}
