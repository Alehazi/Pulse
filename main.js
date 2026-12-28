const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = $('#hero'), art = $('.art'), canvas = $('canvas');
const ctx = canvas.getContext('2d');
let width, height, frame, start = 0, time = 0, visible = true;
let paused = motion.matches, ripple = null;
function size() {
  width = hero.clientWidth;
  height = hero.clientHeight;
  const resolution = Math.min(2, devicePixelRatio);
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
      ctx.fillRect(x+v*4, y, s, s);
    }
  }
  if (ripple) {
    const r = (time-ripple.at)/860;
    ctx.strokeStyle='#eee';
    for(const p of [r,r-.1,r-.25]) if(p>=0 && p<1) {
      ctx.globalAlpha = .6*(1-p)**2;
      ctx.beginPath();
      ctx.arc(ripple.x,ripple.y,Math.min(width,650)*.7*(1-(1-p)**2),0,Math.PI*2);
      ctx.stroke();
    }
    if(r>1.25) ripple = null;
  }
  ctx.globalAlpha = 1;
}
function tick(now) {
  if(!start) start = now;
  const dt = now-start;
  if(dt>=(ripple?14:32)) {
    time += Math.min(dt,80);
    start = now;
    draw();
  }
  frame = requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame);
  start = 0;
  const stop = paused || !visible || document.hidden;
  hero.classList.toggle('paused',stop);
  $('.motion').setAttribute('aria-label',paused?'Play animation':'Pause animation');
  $('.motion use').setAttribute('href',paused?'#play':'#pause');
  if(!stop) frame = requestAnimationFrame(tick);
}
new ResizeObserver(size).observe(hero);
new IntersectionObserver(([entry])=>{visible = entry.isIntersecting;sync()}).observe(hero);
document.addEventListener('visibilitychange',sync);
$('.motion').onclick = () => {paused=!paused;sync()};
motion.addEventListener('change',()=>{paused=motion.matches;sync()});
hero.onpointermove = e => {
  if(paused || e.pointerType!=='mouse' || motion.matches) return;
  const rect = art.getBoundingClientRect();
  art.style.setProperty('--ry',Math.max(-10,Math.min(10,20*((e.clientX-rect.x)/rect.width-.5)))+'deg');
  art.style.setProperty('--rx',-12*((e.clientY-rect.y)/rect.height-.5)+'deg');
};
hero.onpointerleave = () => art.removeAttribute('style');
art.onpointerdown = e => {
  if(paused || motion.matches) return;
  const rect=hero.getBoundingClientRect();
  ripple = {at:time,x:e.clientX-rect.x,y:e.clientY-rect.y};
  $('.tilt').animate([{scale:1},{scale:.92,offset:.24},{scale:1}],{duration:420,easing:'ease-out'});
};
size();sync();

const pace = $('#pace'), run = $('#run'), label = $('.reading span');
let mode=0, timer, since;
function preview() {
  $('output').value = [pace.value,'Max','AFK'][mode];
  label.textContent = ['Clicks per second','No ceiling','Cursor wave'][mode];
  $('.track').hidden = mode!==0;
  $('.scope').hidden = mode===0;
  $('.scope div').style.transform = '';
  pace.style.setProperty('--v',100*(pace.value-1)/99+'%');
}
function stop() {
  clearInterval(timer);timer = null;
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
pace.oninput = stop;
run.onclick = () => {
  if(timer) {stop();return}
  run.setAttribute('aria-pressed','true');
  $('#run span').textContent = 'Stop demo';
  $('#run use').setAttribute('href','#pause');
  since = performance.now();
  function update() {
    const t = Math.min(5,(performance.now()-since)/1000);
    if(mode===2) {
      label.textContent = t===5?'Wave complete':'Moving cursor';
      if(!motion.matches) $('.scope div').style.transform='translate('+Math.sin(t*Math.PI*.8)*96+'px,'+Math.sin(t*Math.PI*1.6)*12+'px)';
    } else {
      const count = Math.floor(t*(mode?1000:+pace.value));
      $('output').value = count;
      label.textContent = 'Simulated clicks';
      if(mode && !motion.matches) $('.scope div').style.transform='scale('+(.85+.15*Math.cos(t*25))+')';
    }
    if(t===5) {
      clearInterval(timer);timer=null;
      $('#run span').textContent='Replay demo';
      $('#run use').setAttribute('href','#play');
      run.setAttribute('aria-pressed','false');
    }
  }
  timer=setInterval(update,mode===2&&!motion.matches?16:50);
  update();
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
