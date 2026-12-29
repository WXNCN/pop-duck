{
const $ = i => document.getElementById(i), num = $('n'), snd = $('snd'), line = $('line'), list = $('skills'), toast = $('toast'), feather = $('feather');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const get = k => {try{return localStorage.getItem(k)}catch{return null}}, put = (k, v) => {try{localStorage.setItem(k, v)}catch{}};
const DUCKLING_EVERY = 50;

// ---- Skills: change a number or add a row here ----
const SKILLS = [
  {id:'loud',    at:25,   name:'Loud bill',      text:'Every click counts double'},
  {id:'helper',  at:75,   name:'Helper duckling',text:'Quacks for you, 1 a second'},
  {id:'combo',   at:150,  name:'Quack combo',    text:'Click fast for up to ×5'},
  {id:'shake',   at:300,  name:'Big shake',      text:'8 seconds of triple quacks', button:true},
  {id:'feather', at:600,  name:'Golden feather', text:'Catch it for a big bonus'},
  {id:'flock',   at:1000, name:'The flock',      text:'10 more quacks a second'},
];
// ---- Wardrobe: opens when the score (the big number) reaches this ----
const WARDROBE_AT = 20000;
const CLOTHES = [
  {slot:'hat',     title:'Hats',      items:[['tophat','Top hat'],['cowboy','Cowboy hat'],['crown','Crown'],['beanie','Beanie'],['cap','Red cap'],['party','Party hat']]},
  {slot:'glasses', title:'Glasses',   items:[['rounds','Round shades'],['aviator','Aviators'],['hearts','Heart glasses']]},
  {slot:'neck',    title:'Neckwear',  items:[['scarf','Striped scarf'],['bowtie','Bow tie'],['chain','Gold chain']]},
  {slot:'outfit',  title:'Outfits',   items:[['sweater','Knit sweater'],['raincoat','Raincoat'],['denim','Denim jacket'],['robe','Royal robe']]},
];
const LAYERS = ['outfit','neck','glasses','hat']; // painted in this order
const SHAKE_FOR = 8, SHAKE_WAIT = 30;

// ---- Saved progress (counts from the first version carry over) ----
let s = {quacks:0, clicks:0, wearing:{}};
try{const o = JSON.parse(get('popduck-v2')); if(o && o.clicks >= 0 && o.quacks >= 0) s = {quacks:+o.quacks, clicks:+o.clicks, wearing:o.wearing || {}}; else {const n = Math.max(0, parseInt(get('popduck-count'))||0); s = {quacks:n, clicks:n, wearing:{}}}}catch{}
let sound = get('popduck-sound') !== 'off', dirty = false;
const save = () => {put('popduck-v2', JSON.stringify(s)); dirty = false};
const has = id => s.clicks >= SKILLS.find(k => k.id === id).at;

// ---- The number ----
let shown = '';
function drawNumber(pop){
  const t = Math.floor(s.quacks).toLocaleString('en-US');
  if(t === shown) return;
  if(t.length !== shown.length){num.innerHTML = [...t].map(c => `<i>${c}</i>`).join(''); num.style.setProperty('--fit', Math.min(1, 4/t.length, innerWidth/(t.length*110)*1.1)); fitLine()}
  [...t].forEach((c, i) => {const el = num.children[i], changed = el.textContent !== c; el.textContent = c;
    if(pop && !calm && (changed || t.length !== shown.length)) el.animate([{transform:'scale(1.12,.72)'},{transform:`translateY(-16%) rotate(${Math.random()*14-7}deg) scale(.94,1.14)`,offset:.35},{transform:'scale(1.05,.93)',offset:.7},{transform:'none'}],{duration:300,easing:'ease-out'})});
  shown = t;
}
function plus(n, x, y){
  if(document.querySelectorAll('.plus').length > 14) return;
  const e = document.createElement('div'); e.className = 'plus'; e.textContent = '+'+n; document.body.append(e);
  e.style.left = Math.max(8, Math.min(innerWidth-90, x-20+Math.random()*40-20))+'px'; e.style.top = y-40+'px';
  e.animate([{transform:'scale(.5)',opacity:0},{transform:'translateY(-20px) scale(1.1)',opacity:1,offset:.2},{transform:'translateY(-110px)',opacity:0}],{duration:850,easing:'ease-out'}).onfinish = () => e.remove();
}

// ---- Ducklings: one joins the line every 50 clicks ----
const MAX = 8;
function fitLine(){line.style.width = Math.max(num.offsetWidth, 60)+'px'}
function drawLine(arrive){
  const n = Math.floor(s.clicks/DUCKLING_EVERY), show = Math.min(n, MAX);
  while(line.querySelectorAll('img').length < show){const h = document.createElement('span'), i = new Image(); i.src = 'duckling.png'; i.alt = ''; h.append(i); line.prepend(h)}
  let m = $('more'); if(n > MAX){if(!m){m = document.createElement('span'); m.id = 'more'; line.append(m)} m.textContent = '+'+(n-MAX)}
  line.setAttribute('aria-label', n+' ducklings');
  if(!arrive) return;
  peep();
  const el = line.querySelector('img');
  if(calm) return;
  // It runs in from the left edge, waddling, then hops up into place.
  const from = -(line.getBoundingClientRect().left+110), steps = 12, f = [];
  for(let i = 0; i <= steps; i++) f.push({transform:`translate(${from*(1-i/steps)}px,${i%2?-7:0}px) rotate(${i===steps?0:i%2?9:-9}deg)`});
  f.push({transform:'translateY(-30px) rotate(-8deg)'},{transform:'scale(1.1,.85)'},{transform:'none'});
  el.animate(f, {duration:1500});
}
function hopLine(){if(!calm) line.querySelectorAll('img').forEach((i, k) => {if(!i.getAnimations().length) i.animate([{transform:'none'},{transform:`translateY(-${8+Math.random()*9}px) rotate(${Math.random()*16-8}deg)`},{transform:'none'}],{duration:210,delay:k*18})})}

// ---- Skill cards ----
list.innerHTML = SKILLS.map(k => `<li data-id="${k.id}"><${k.button?'button disabled':'div'} class="card" id="skill-${k.id}"><b>${k.name}</b><span>${k.text}</span><small></small></${k.button?'button':'div'}></li>`).join('');
let shakeEnd = 0, shakeReady = 0;
const shaking = () => performance.now() < shakeEnd;
function drawSkills(){
  const t = performance.now();
  for(const k of SKILLS){
    const li = list.querySelector(`[data-id=${k.id}]`), card = li.firstChild, got = s.clicks >= k.at, note = li.querySelector('small');
    let msg = got ? 'Unlocked' : `${(k.at-s.clicks).toLocaleString('en-US')} clicks to go`, p = got ? 0 : s.clicks/k.at*100;
    if(k.button){
      const on = t < shakeEnd, wait = t < shakeReady; card.disabled = !got || wait; card.classList.toggle('ready', got && !wait);
      if(got){msg = on ? `Shaking! ${Math.ceil((shakeEnd-t)/1000)}s` : wait ? `Ready in ${Math.ceil((shakeReady-t)/1000)}s` : 'Press to start'; p = on ? (shakeEnd-t)/SHAKE_FOR/10 : 0}
    }
    li.classList.toggle('got', got); card.style.setProperty('--p', p+'%'); if(note.textContent !== msg) note.textContent = msg;
  }
  $('sub').textContent = `${s.clicks.toLocaleString('en-US')} ${s.clicks===1?'click':'clicks'}, next duckling in ${DUCKLING_EVERY-s.clicks%DUCKLING_EVERY}`;
}
let toastT;
function say(title, text){toast.innerHTML = '<b></b><span></span>'; toast.firstChild.textContent = title; toast.lastChild.textContent = text; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 3200)}
$('skill-shake').addEventListener('click', () => {
  if(!has('shake') || performance.now() < shakeReady) return;
  shakeEnd = performance.now()+SHAKE_FOR*1000; shakeReady = shakeEnd+SHAKE_WAIT*1000; scene.power = 1.7; drawSkills();
  const go = () => {if(shaking()){scene.shake(); setTimeout(go, 95)} else scene.power = 1}; go();
});

// ---- Wardrobe ----
const wbtn = $('wardrobe'), closet = $('closet');
const wardrobeOpen = () => s.quacks >= WARDROBE_AT;
const wardrobeLeft = () => Math.max(1, WARDROBE_AT-Math.floor(s.quacks));
let wasOpen = wardrobeOpen();
{
  let n = 0;
  $('racks').innerHTML = CLOTHES.map(c => `<h3>${c.title}</h3><div class="rack">${c.items.map(([id, name]) => {const i = n++; return `<button id="wear-${id}" data-slot="${c.slot}" data-item="${id}" aria-pressed="false"><i style="background-position:${i%4/3*100}% ${Math.floor(i/4)/3*100}%"></i>${name}</button>`}).join('')}</div>`).join('');
}
function drawWardrobe(){
  const ok = wardrobeOpen(), left = wardrobeLeft();
  if(ok && !wasOpen){wasOpen = true; say('Wardrobe unlocked!', 'Open it to dress up your duck'); dressUp()}
  wbtn.classList.toggle('got', ok); wbtn.setAttribute('aria-disabled', !ok);
  wbtn.style.setProperty('--p', ok ? '0%' : s.quacks/WARDROBE_AT*100+'%');
  const t = ok ? 'Wardrobe' : `Wardrobe in ${left.toLocaleString('en-US')}`; if($('wlabel').textContent !== t) $('wlabel').textContent = t;
}
function dressUp(){
  for(const b of closet.querySelectorAll('[data-item]')) b.setAttribute('aria-pressed', s.wearing[b.dataset.slot] === b.dataset.item);
  const known = CLOTHES.flatMap(c => c.items.map(i => i[0]));
  scene.wear(wardrobeOpen() ? LAYERS.filter(l => known.includes(s.wearing[l])).map(l => ({name:s.wearing[l], head:l === 'hat' || l === 'glasses'})) : []).catch(() => say('That one did not load', 'Check your connection and try again'));
}
function showCloset(on){closet.hidden = !on; wbtn.setAttribute('aria-expanded', on); document.body.classList.toggle('dressing', on); if(on) $('cclose').focus(); else wbtn.focus()}
const changed = () => {save(); dressUp(); scene.shake(); play(1, .5)};
wbtn.addEventListener('click', () => wardrobeOpen() ? showCloset(closet.hidden) : say('The wardrobe is locked', `Score ${wardrobeLeft().toLocaleString('en-US')} more to open it`));
$('cclose').addEventListener('click', () => showCloset(false));
closet.addEventListener('click', e => {const b = e.target.closest('[data-item]'); if(!b) return; const {slot, item} = b.dataset; s.wearing[slot] = s.wearing[slot] === item ? null : item; changed()});
$('bare').addEventListener('click', () => {s.wearing = {}; changed()});
$('mix').addEventListener('click', () => {for(const c of CLOTHES) s.wearing[c.slot] = Math.random() < .85 ? c.items[Math.floor(Math.random()*c.items.length)][0] : null; changed()});
addEventListener('keydown', e => {if(e.key === 'Escape' && !closet.hidden) showCloset(false)});

// ---- Golden feather ----
let featherAnim;
function floatFeather(){
  if(!has('feather') || !feather.hidden || document.hidden) return;
  feather.hidden = false; const x = innerWidth*(.45+Math.random()*.4), h = innerHeight, sway = Math.min(90, innerWidth*.12), f = [];
  for(let i = 0; i <= 8; i++) f.push({transform:`translate(${Math.min(innerWidth-100, x+(i%2?sway:-sway))}px,${-100+(h*.78+100)*i/8}px) rotate(${i%2?28:-28}deg)`, easing:'ease-in-out'});
  featherAnim = feather.animate(f, {duration:calm?14000:9500}); featherAnim.onfinish = () => {feather.hidden = true};
}
let nextFeather = 12;
feather.addEventListener('pointerdown', e => {e.preventDefault(); catchFeather(e.clientX, e.clientY)});
feather.addEventListener('click', e => {if(!feather.hidden) catchFeather(innerWidth/2, innerHeight/2)});
function catchFeather(x, y){if(feather.hidden) return; feather.hidden = true; featherAnim.cancel(); const bonus = Math.max(200, Math.round(s.quacks*.05)); s.quacks += bonus; plus(bonus.toLocaleString('en-US'), x, y); say('Golden feather!', `+${bonus.toLocaleString('en-US')} quacks`); peep(); drawNumber(true); save()}

// ---- Sound ----
let ac, quack;
// The quack: a buzzy falling note, roughened, pushed through three nasal "duck throat" resonances.
function makeQuack(rate){
  const len=.26,N=Math.floor(rate*len),src=new Float32Array(N),out=new Float32Array(N);
  let ph=0;
  for(let i=0;i<N;i++){
    const t=i/rate,f=t<.035?215+2000*t:285-620*(t-.035);
    ph=(ph+f/rate)%1;
    const rasp=.72+.28*Math.sin(2*Math.PI*f/2*t);
    src[i]=(Math.exp(-ph*9)*2-.22+(Math.random()-.5)*.22)*rasp;
  }
  for(const [f0,f1,q,g] of [[850,1150,5,1],[1900,1650,7,.8],[3000,2700,8,.4]]){
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<N;i++){
      const w=2*Math.PI*(f0+(f1-f0)*Math.min(1,i/N*2.5))/rate,al=Math.sin(w)/(2*q),x=src[i];
      const y=(al*(x-x2)+2*Math.cos(w)*y1-(1-al)*y2)/(1+al);
      x2=x1;x1=x;y2=y1;y1=y;out[i]+=y*g;
    }
  }
  let peak=0;
  for(let i=0;i<N;i++){const t=i/rate;out[i]=Math.tanh(out[i]*2.5)*Math.min(1,t/.008)*Math.min(1,(len-t)/.11);peak=Math.max(peak,Math.abs(out[i]))}
  return out.map(v=>v/peak*.7);
}
function audio(){
  if(!sound) return;
  try{
    if(!ac){ac = new (window.AudioContext||window.webkitAudioContext)(); const d = makeQuack(ac.sampleRate); quack = ac.createBuffer(1, d.length, ac.sampleRate); quack.getChannelData(0).set(d)}
    if(ac.state !== 'running') ac.resume().catch(() => {});
  }catch{}
}
function play(rate, vol, delay = 0){
  audio(); if(!sound || !quack) return;
  const o = ac.createBufferSource(), g = ac.createGain();
  o.buffer = quack; o.playbackRate.value = rate; g.gain.value = vol; o.connect(g).connect(ac.destination); o.start(ac.currentTime+delay);
}
const peep = () => {for(const d of [0,.14,.28]) play(2.5+Math.random()*.4, .3, d)};

// ---- Clicking ----
const held = new Set(); let streak = 0, lastClick = 0;
const combo = () => has('combo') ? Math.min(5, 1+Math.floor(streak/10)) : 1;
function press(id, x, y){
  if(held.has(id)) return; held.add(id);
  const t = performance.now(); streak = t-lastClick < 600 ? streak+1 : 1; lastClick = t;
  const gain = (has('loud')?2:1)*combo()*(shaking()?3:1);
  s.clicks++; s.quacks += gain; save();
  scene.press(); play(.92+Math.random()*.18, .6); drawNumber(true); hopLine();
  if(x === undefined) [x, y] = scene.head(); plus(gain, x, y);
  if(s.clicks%DUCKLING_EVERY === 0) drawLine(true);
  const k = SKILLS.find(k => k.at === s.clicks); if(k){say('New skill: '+k.name, k.text); list.querySelector(`[data-id=${k.id}]`).scrollIntoView({block:'nearest',inline:'center'})}
  drawSkills(); drawCombo(); drawWardrobe();
}
function drawCombo(){const c = combo(), on = c > 1 && performance.now()-lastClick < 600; $('combo').classList.toggle('on', on); if(on) $('combo').textContent = 'Combo ×'+c}
function release(id){held.delete(id); if(!held.size) scene.release()}

const ui = e => e.target.closest?.('#snd,#skills,#feather,#wardrobe,#closet');
addEventListener('pointerdown', e => {if(!ui(e) && e.button === 0) press(e.pointerId, e.clientX, e.clientY)});
// Phones only unlock audio when the finger lifts, so try again here.
addEventListener('pointerup', e => {release(e.pointerId); if(!ui(e)) audio()});
addEventListener('pointercancel', e => release(e.pointerId));
let mx, my, mt;
addEventListener('pointermove', e => {const t = e.timeStamp, d = Math.max(8, t-mt); if(mt && d < 120) scene.nudge((e.clientX-mx)/d, (e.clientY-my)/d); mx = e.clientX; my = e.clientY; mt = t; scene.lean(mx, my)});
addEventListener('keydown', e => {
  if(e.repeat){if(held.has(e.code)) e.preventDefault(); return}
  if(e.ctrlKey||e.metaKey||e.altKey||/^(Tab|Shift|Control|Alt|Meta|Escape|CapsLock|F\d+)$/.test(e.key)) return;
  if(ui(e) && /^(Enter| )$/.test(e.key)) return;
  e.preventDefault(); press(e.code)});
addEventListener('keyup', e => {if(held.has(e.code)){e.preventDefault(); release(e.code)}});
addEventListener('blur', () => {held.clear(); release()});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', () => {shown = ''; drawNumber()});
// Screen readers send a click with no pointer or key behind it.
$('duck').addEventListener('click', e => {if(e.detail === 0 && !e.pointerType){press('sr'); setTimeout(() => release('sr'), 120)}});
snd.addEventListener('click', () => {sound = !sound; put('popduck-sound', sound?'on':'off'); snd.setAttribute('aria-pressed', sound); audio()});

// ---- Helpers quack on their own while the page is open ----
let last = performance.now();
setInterval(() => {
  const t = performance.now(), dt = Math.min(1, (t-last)/1000); last = t;
  const rate = (has('helper')?1:0)+(has('flock')?10:0);
  if(rate && !document.hidden){s.quacks += rate*dt; dirty = true; drawNumber(false)}
  drawSkills(); drawCombo(); drawWardrobe();
  if(has('feather') && (nextFeather -= dt) < 0){nextFeather = 25+Math.random()*20; floatFeather()}
}, 200);
setInterval(() => {if(dirty) save()}, 2000);
addEventListener('pagehide', save);

snd.setAttribute('aria-pressed', sound); drawNumber(); drawLine(); drawSkills(); drawWardrobe(); dressUp();
document.fonts?.ready.then(fitLine);
}
