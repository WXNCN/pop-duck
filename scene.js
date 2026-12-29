// Draws the duck photo with WebGL and bends it, so the head, body and water move like the real thing.
// Exposes: scene.press(), scene.release(), scene.nudge(vx,vy), scene.lean(x,y), scene.power
const scene = (() => {
  // Positions are fractions of each photo (x from the left, y from the top).
  const PHOTOS = {
    wide:   {a:'wide-closed.jpg', b:'wide-open.jpg', asp:16/9, fit:{k:1, x:0, y:0}, openShift:[-2,-8], focus:[.56,.5], head:[.64,.388], headR:[.115,.15], neck:[.61,.505], body:[.45,.55], bodyR:[.27,.14], water:.64},
    square: {a:'closed.jpg', b:'open.jpg', asp:1, lift:.145, fit:{k:1, x:-942, y:-151}, openShift:[0,-4], focus:[.82,.28], head:[.62,.36], headR:[.24,.18], neck:[.57,.53], body:[.36,.58], bodyR:[.46,.2], water:.72},
  };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? .15 : 1;
  const root = document.documentElement, btn = document.getElementById('duck');
  const [imgA, imgB] = btn.querySelectorAll('img'), cv = document.getElementById('gl'), fx = document.getElementById('fx'), c2 = fx.getContext('2d');

  // A spring that rings and dies away: f = shakes per second, z = how fast it settles.
  const spring = (f, z) => ({x:0, v:0, to:0, step(dt){const w = f*6.283; this.v += (-w*w*(this.x-this.to) - 2*z*w*this.v)*dt; this.x += this.v*dt}});
  const tilt = spring(6.5,.11), turn = spring(8,.1), hx = spring(5,.16), hy = spring(5,.16), rock = spring(1.7,.13), bob = spring(1.3,.16);
  const springs = [tilt, turn, hx, hy, rock, bob];
  let photo, gl, U, tex = [], ready = false, bill = 0, open = false, ruffle = 0, ripples = [], ri = 0, drops = [], W = 0, H = 0, dpr = 1, side = 1;
  const api = {power:1};

  const VS = 'attribute vec2 p;varying vec2 s;void main(){s=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 s;uniform sampler2D A,B;uniform vec2 S,O,head,headR,neck,body,bodyR,hs;
uniform float asp,water,T,bill,tilt,turn,rock,bob,ruffle;uniform vec2 R[5];
vec2 rot(vec2 v,float a){float c=cos(a),d=sin(a);return vec2(c*v.x-d*v.y,d*v.x+c*v.y);}
void main(){
 vec2 k=vec2(asp,1.),u=s*S+O,p=u*k,q=p;
 float under=smoothstep(water-.004,water+.03,u.y);
 float bd=length((u-body)/bodyR), bw=(1.-smoothstep(.85,1.5,bd))*(1.-under);
 vec2 he=(u-head)/headR;if(he.y<0.)he.y*=.45; // hats move with the head
 float hd=length(he), hw=1.-smoothstep(.85,1.75,hd);
 vec2 bp=vec2(body.x,water)*k;
 vec2 dB=rot(p-bp,-rock)-(p-bp)-vec2(0.,bob);
 q+=dB*max(bw,hw*(1.-under));
 vec2 n=neck*k,hc=head*k;
 vec2 dH=rot(p-n,-tilt)-(p-n)-hs;
 dH.x-=(p.x-hc.x)*turn;
 q+=dH*hw;
 // loose feathers: a fast shiver that travels from the head down the back
 float feather=max(bw,hw)*(1.-under)*ruffle;
 q+=feather*vec2(.0011,.0006)*vec2(sin(p.y*150.+p.x*60.-T*52.),sin(p.x*130.+p.y*50.-T*47.));
 // water: slow swell, plus a ring for every quack
 float lit=0.;float depth=smoothstep(water-.01,water+.05,u.y);
 vec2 wp=(p-vec2(body.x*asp+.03,water+.02))*vec2(1.,3.4);float wd=length(wp);
 q+=depth*vec2(.0022*sin(u.y*90.+T*1.6)+.0012*sin(u.y*47.-T*1.1+p.x*9.),0.);
 q.x+=depth*(tilt*.05+rock*.12)*(1.-smoothstep(.2,.8,wd));
 for(int i=0;i<5;i++){float t=R[i].x,g=R[i].y,r=.12+t*.55;
  float e=g*exp(-t*1.5)*exp(-pow((wd-r)*7.,2.));float h=sin((wd-r)*62.)*e;
  q+=depth*vec2(wp.x,wp.y*.4)/(wd+.05)*h*.011;lit+=depth*h;}
 vec2 t=q/k;t.y=t.y<0.?-t.y*.5:t.y;t=clamp(t,.001,.999); // above the photo, mirror the blurred background
 vec3 c=mix(texture2D(A,t).rgb,texture2D(B,t).rgb,bill);
 c+=c*lit*.55+vec3(.9,.72,.36)*max(lit,0.)*.07;
 gl_FragColor=vec4(c,1.);}`;

  function initGL(){
    gl = cv.getContext('webgl', {alpha:false, antialias:false}); if(!gl) return;
    const sh = (t, src) => {const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if(!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o};
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = new Proxy({}, {get:(o, k) => o[k] ??= gl.getUniformLocation(pr, k)});
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
    tex = [0,1].map(i => {const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D, t);
      for(const [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t});
    cv.addEventListener('webglcontextlost', () => {gl = null; root.classList.remove('live')});
  }
  async function pick(){
    const want = innerWidth/innerHeight > 1.1 ? PHOTOS.wide : PHOTOS.square;
    if(want === photo) return;
    photo = want; ready = false; root.classList.remove('live');
    btn.style.setProperty('--fx', want.focus[0]*100+'%'); btn.style.setProperty('--fy', want.focus[1]*100+'%');
    imgA.src = want.a; imgB.src = want.b;
    try{
      await Promise.all([imgA.decode(), imgB.decode()]);
      if(photo !== want || !gl) return;
      await dress(); if(photo !== want) return;
      ready = true; draw(0); root.classList.add('live');
    }catch(e){console.warn('Showing the plain photo:', e.message)}
  }
  // ---- Clothes ----
  // Each garment is a cut-out drawn in the wide photo's coordinates. It is painted onto both photos
  // (bill closed, bill open) before they go to WebGL, so it bends and shakes with the duck.
  const CUT = {x:700, y:130, w:1260, h:830}, cache = {};
  const load = n => cache[n] ??= new Promise((ok, no) => {const i = new Image(); i.onload = () => ok(i); i.onerror = () => {delete cache[n]; no(Error('Could not load '+n))}; i.src = `clothes/${n}.webp`});
  let worn = [], job = 0;
  async function dress(){
    const me = ++job, p = photo, names = worn, parts = await Promise.all(names.map(w => load(w.name)));
    if(me !== job || p !== photo || !gl) return;
    [imgA, imgB].forEach((im, i) => {
      let src = im;
      if(parts.length){
        src = document.createElement('canvas'); src.width = im.naturalWidth; src.height = im.naturalHeight;
        const c = src.getContext('2d'), f = p.fit, wl = p.water*src.height; c.drawImage(im, 0, 0);
        parts.forEach((g, k) => {
          const o = i && names[k].head ? p.openShift : [0,0], x = CUT.x*f.k+f.x+o[0], y = CUT.y*f.k+f.y+o[1], w = CUT.w*f.k, h = CUT.h*f.k;
          c.drawImage(g, x, y, w, h);
          // its reflection: tint the water that is already in the photo
          c.save(); c.beginPath(); c.rect(0, wl, src.width, src.height); c.clip(); c.translate(0, 2*wl); c.scale(1, -1);
          for(const [mode, a] of [['multiply', .7], ['color', .55]]){c.globalCompositeOperation = mode; c.globalAlpha = a; c.drawImage(g, x, y, w, h)} c.restore();
        });
      }
      gl.activeTexture(gl.TEXTURE0+i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    });
  }
  api.wear = list => {worn = list; return ready ? dress() : Promise.resolve()};
  // object-fit:cover, as numbers
  function frame(){
    const v = W/H, a = photo.asp, s = v > a ? [1, a/v] : [v/a, 1];
    return {s, o:[(1-s[0])*photo.focus[0], (1-s[1])*photo.focus[1]-(photo.lift||0)]};
  }
  const toScreen = (x, y) => {const f = frame(); return [(x-f.o[0])/f.s[0]*W, (y-f.o[1])/f.s[1]*H]};
  function size(){
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio||1, 2);
    for(const c of [cv, fx]){c.width = W*dpr; c.height = H*dpr}
    if(gl) gl.viewport(0, 0, cv.width, cv.height);
    pick();
  }
  function draw(T){
    if(!gl || !ready) return;
    const f = frame(), p = photo, k = p.asp > 1 ? 1 : 1.25;
    const two = (n, a) => gl.uniform2f(U[n], a[0], a[1]), one = (n, a) => gl.uniform1f(U[n], a);
    two('S', f.s); two('O', f.o); for(const n of ['head','headR','neck','body','bodyR']) two(n, p[n]);
    one('asp', p.asp); one('water', p.water); one('T', T); one('bill', bill);
    one('tilt', tilt.x); one('turn', turn.x); two('hs', [hx.x*k, hy.x*k]);
    one('rock', rock.x + Math.sin(T*.9)*.004*calm); one('bob', bob.x*k + Math.sin(T*1.25)*.0022*calm); one('ruffle', Math.min(ruffle, 1.6));
    const r = new Float32Array(10); ripples.forEach((q, i) => {r[i*2] = T-q.t; r[i*2+1] = q.g}); gl.uniform2fv(U.R, r);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function spray(n){
    if(!photo) return;
    for(let i = 0; i < n && drops.length < 220; i++){
      const head = Math.random() < .65, c = head ? photo.head : photo.body, r = head ? photo.headR : photo.bodyR, a = -Math.PI*Math.random();
      const [x, y] = toScreen(c[0]+Math.cos(a)*r[0]*.75, c[1]+Math.sin(a)*r[1]*.75), v = H*(.25+Math.random()*.65);
      drops.push({x, y, vx:Math.cos(a)*v*1.1, vy:Math.sin(a)*v*.8-H*.12, r:(.6+Math.random()*Math.random()*2.6)*H/800, life:0});
    }
  }
  function rain(dt){
    c2.setTransform(dpr,0,0,dpr,0,0); c2.clearRect(0,0,W,H); if(!drops.length) return;
    const floor = toScreen(0, photo.water+.06)[1]; c2.lineCap = 'round';
    drops = drops.filter(d => {
      d.life += dt; d.vy += H*2.1*dt; d.vx *= 1-1.2*dt; d.x += d.vx*dt; d.y += d.vy*dt;
      c2.strokeStyle = `rgba(240,246,232,${Math.min(.8, .95-d.life*.7)})`; c2.lineWidth = d.r;
      c2.beginPath(); c2.moveTo(d.x, d.y); c2.lineTo(d.x-d.vx*.014, d.y-d.vy*.014); c2.stroke();
      return d.y < floor && d.life < 1.3;
    });
  }
  const now = () => performance.now()/1000;
  function kick(g){
    g *= calm; side = -side; const j = () => .75+Math.random()*.5;
    tilt.v += side*2.3*g*j(); turn.v += side*5*g*j(); hx.v += side*.2*g*j(); hy.v -= .16*g*j();
    rock.v += side*.16*g*j(); bob.v += .075*g; ruffle = Math.min(1.8, ruffle+.75*g);
    for(const [s, m] of [[tilt,4.4],[turn,9],[hx,.45],[hy,.4],[rock,.4],[bob,.2]]) s.v = Math.max(-m, Math.min(m, s.v));
  }
  api.press = () => {open = true; btn.classList.add('open'); kick(api.power); ripples[ri++%5] = {t:now(), g:Math.min(1.5, .8*api.power)*calm}; spray(Math.round(9*api.power*calm))};
  api.release = () => {open = false; btn.classList.remove('open')};
  // Mouse movement pushes the duck about, and it keeps half an eye on the pointer.
  api.nudge = (vx, vy) => {const c = (v, m) => Math.max(-m, Math.min(m, v))*calm; turn.v += c(vx*.55,.8); tilt.v += c(vx*.22+vy*.1,.4); hx.v += c(vx*.03,.04); rock.v += c(vx*.02,.03); ruffle = Math.min(1, ruffle+Math.min(.12, Math.hypot(vx,vy)*.04))};
  api.lean = (x, y) => {tilt.to = (y/H-.4)*.09*calm; hx.to = (x/W-.55)*.014*calm};
  api.shake = () => {kick(.8); spray(Math.round(6*calm))};
  api.head = () => photo ? toScreen(...photo.head) : [W/2, H/3];
  let last = now();
  function tick(){
    const t = now(); let dt = Math.min(.05, t-last); last = t;
    for(let n = 6; n--;) springs.forEach(s => s.step(dt/6));
    bill += ((open?1:0)-bill)*Math.min(1, dt*(open?42:26)); if(bill < .01) bill = 0; if(bill > .99) bill = 1;
    ruffle *= Math.exp(-dt*3.2); draw(t); rain(dt); requestAnimationFrame(tick);
  }
  try{initGL()}catch(e){console.warn(e.message); gl = null}
  size(); addEventListener('resize', size); requestAnimationFrame(tick);
  return api;
})();
