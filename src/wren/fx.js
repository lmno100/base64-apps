export function createFX(canvas) {
  const KEYS = 'warm blur grain split melt tear trails mirror eyes invert thermal glyph vignette pulse zoom dark tint'.split(' ');
  // these move overall brightness, so they are slew-limited (no strobing, whatever the caller does)
  const SLOW = ['invert', 'thermal', 'glyph', 'dark', 'tint'];
  const look = Object.fromEntries(KEYS.map(k => [k, 0]));
  const eff = { ...look };
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const clamp = v => Math.min(1, Math.max(0, +v || 0));
  const stand = make(2, 2), sg = stand.getContext('2d');
  let source = null, api, last = 0, clock = 0, first = true, dead = false;

  // ---------- stand-in: a dim room and someone sitting very close ----------
  function soft(color, blur, path) { // blurred fill through the shadow trick (works in Safari too)
    sg.save();
    sg.shadowColor = color; sg.shadowBlur = blur; sg.shadowOffsetX = 4000;
    sg.translate(-4000, 0); sg.fillStyle = '#000';
    sg.beginPath(); path(); sg.fill(); sg.restore();
  }
  function glow(x, y, r, c) {
    const g = sg.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = g; sg.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function drawStand(t, aspect, calm) {
    const W = Math.round(aspect > 1 ? 480 : 480 * aspect), H = Math.round(aspect > 1 ? 480 / aspect : 480);
    if (stand.width !== W || stand.height !== H) { stand.width = W; stand.height = H; }
    const s = t * (calm ? 0.6 : 1), U = Math.min(H, W * 1.5), cx = W / 2, ey = H * 0.43;
    const wall = sg.createLinearGradient(0, 0, W, H);
    wall.addColorStop(0, '#454655'); wall.addColorStop(0.55, '#2f2a36'); wall.addColorStop(1, '#151218');
    sg.fillStyle = wall; sg.fillRect(0, 0, W, H);
    glow(W * 0.9, H * 0.34, U * 0.55, 'rgba(204,134,72,.6)');   // lamp
    glow(W * 0.9, H * 0.33, U * 0.09, 'rgba(255,205,140,.75)');
    for (let i = 0; i < 9; i++)                                  // moonlit blinds
      soft('rgba(108,132,170,.3)', 6, () => sg.rect(W * 0.02, H * (0.08 + i * 0.043), W * 0.25, H * 0.02));
    soft('rgba(3,2,5,.9)', 14, () => sg.rect(W * 0.67, H * 0.12, W * 0.13, H * 0.9));  // door left ajar
    soft('rgba(80,62,54,.5)', 3, () => sg.rect(W * 0.34, H * 0.1, W * 0.13, H * 0.11)); // frame
    soft('rgba(12,10,14,.9)', 3, () => sg.rect(W * 0.355, H * 0.115, W * 0.1, H * 0.08));

    const breath = Math.sin(s * 1.45), sway = Math.sin(s * 0.37) + 0.5 * Math.sin(s * 0.83);
    const x = cx + sway * U * 0.012, y = ey + U * 0.015 - breath * U * 0.005;
    const tilt = Math.sin(s * 0.21) * 0.05 + Math.pow(Math.max(0, Math.sin(s * 0.13 - 1)), 12) * 0.2;
    const body = (dx, dy) => () => {                             // shoulders
      const b = 1 + breath * 0.018, top = y + U * 0.2 + dy - breath * U * 0.006, ox = cx + (x - cx) * 0.5 + dx;
      sg.moveTo(ox - U * 0.43 * b, H + 60);
      sg.bezierCurveTo(ox - U * 0.4 * b, top + U * 0.12, ox - U * 0.22, top + U * 0.11, ox - U * 0.075, top);
      sg.lineTo(ox - U * 0.065, top - U * 0.09); sg.lineTo(ox + U * 0.065, top - U * 0.09); sg.lineTo(ox + U * 0.075, top);
      sg.bezierCurveTo(ox + U * 0.22, top + U * 0.11, ox + U * 0.4 * b, top + U * 0.12, ox + U * 0.43 * b, H + 60);
    };
    const head = (dx, dy, k = 1) => () => sg.ellipse(x + dx, y + dy, U * 0.122 * k, U * 0.166 * k, tilt, 0, 7);
    const hair = (dx, dy) => () => {
      const px = x + dx, py = y + dy;
      sg.moveTo(px - U * 0.15, py + U * 0.19);
      sg.bezierCurveTo(px - U * 0.18, py - U * 0.08, px - U * 0.12, py - U * 0.21, px + U * 0.01, py - U * 0.2);
      sg.bezierCurveTo(px + U * 0.14, py - U * 0.2, px + U * 0.17, py - U * 0.06, px + U * 0.155, py + U * 0.2);
      sg.quadraticCurveTo(px + U * 0.1, py + U * 0.17, px + U * 0.09, py);
      sg.quadraticCurveTo(px, py - U * 0.17, px - U * 0.095, py);
      sg.quadraticCurveTo(px - U * 0.09, py + U * 0.15, px - U * 0.15, py + U * 0.19);
    };
    soft('rgba(128,154,200,.8)', 7, body(-U * 0.012, -U * 0.006)); // rim light: cold left, warm right
    soft('rgba(196,128,78,.75)', 7, body(U * 0.012, -U * 0.004));
    soft('#131017', 6, body(0, U * 0.004));
    soft('rgba(128,154,200,.8)', 7, hair(-U * 0.01, -U * 0.005));
    soft('rgba(196,128,78,.75)', 7, hair(U * 0.01, -U * 0.003));
    soft('#382b30', 8, head(0, 0));                               // a face, barely
    soft('#0d0a10', 5, hair(0, 0));
    sg.save(); sg.beginPath(); head(0, 0)(); sg.clip();
    glow(x + U * 0.09, y + U * 0.01, U * 0.14, 'rgba(170,106,72,.4)');
    glow(x - U * 0.09, y - U * 0.02, U * 0.13, 'rgba(98,120,165,.35)');
    glow(x + U * 0.006, y + U * 0.035, U * 0.035, 'rgba(150,110,105,.3)');  // nose
    for (const d of [-1, 1]) glow(x + d * U * 0.052, y - U * 0.018, U * 0.043, 'rgba(3,2,6,.85)');
    glow(x, y + U * 0.085, U * 0.045, 'rgba(6,3,8,.55)');
    sg.restore();
    if (Math.sin(s * 0.9) + Math.sin(s * 2.3) < 1.75)             // eye glints; they blink
      for (const d of [-1, 1]) glow(x + d * U * 0.05, y - U * 0.014 + d * tilt * U * 0.05, U * 0.011, 'rgba(205,215,235,.75)');
  }

  function picture(t, aspect, calm) { // whatever should be on screen, never an unready video
    const w = source && (source.videoWidth || source.width), h = source && (source.videoHeight || source.height);
    if (w > 1 && h > 1 && (source.readyState === undefined || source.readyState >= 2)) return [source, w, h];
    drawStand(t, aspect, calm);
    return [stand, stand.width, stand.height];
  }

  // ---------- sizing ----------
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return;
    let k = Math.min(window.devicePixelRatio || 1, 2);
    k = Math.min(k, 1280 / Math.max(cw, ch));
    const w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  // ---------- WebGL2 ----------
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  const HEAD = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D A, B, C;
uniform vec2 res, src;
uniform float T, K, decay, px, calm;
uniform vec3 tc;
uniform float ${KEYS.map(k => 'u_' + k).join(',')};
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+1.),f.x), f.y); }
float fbm(vec2 p){ return .55*vn(p)+.3*vn(p*2.1+7.)+.15*vn(p*4.3+19.); }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
`;
  // pass 1: the camera, bent
  const SCENE = HEAD + `
vec2 asp;
vec3 tap(vec2 p){ return texture(A, vec2(1.-p.x, p.y)).rgb; }
void main(){
  vec2 s = vec2(uv.x, 1.-uv.y);                       // screen, y down
  float ra = res.x/res.y, sa = src.x/src.y;
  asp = vec2(sa, 1.);
  float beat = mix(pow(max(sin(T*5.2),0.),8.) + .6*pow(max(sin(T*5.2-1.1),0.),8.), .5+.5*sin(T*1.3), calm);
  float z = 1. + u_zoom*.6 + u_pulse*.07*beat + u_melt*.03 + u_tear*.04;
  vec2 p = (s-.5)/z * vec2(min(ra/sa,1.), min(sa/ra,1.)) + .5;   // cover fit

  // tear: slices slip sideways in short bursts
  float step_ = floor(T*mix(9.,1.2,calm));
  float band = floor(p.y*14. + vn(vec2(p.y*31., step_))*3.);
  float r = h21(vec2(band, step_));
  float cut = step(1.-u_tear*.42, r);
  p.x += cut*(h21(vec2(step_, band))-.5)*.22*u_tear*mix(1.,.15,calm);
  p.y += cut*step(.93, r)*.05*mix(1.,0.,calm);

  // melt: uneven columns of the face run downwards, slowly
  float col = p.x*sa;
  float drip = pow(fbm(vec2(col*11. + fbm(vec2(p.y*3., T*.1))*1.4, T*.06)), 3.)*1.5
             + pow(vn(vec2(col*38., T*.11+3.)), 6.)*.5;
  float low = smoothstep(.22, .75, p.y);
  float run = u_melt*low*drip*(.3+.06*sin(T*.5+col*5.))*(.75+.5*fbm(vec2(col*4., T*.09)));
  p.y -= run;
  p.x += u_melt*(fbm(p*vec2(5.,7.) + vec2(0.,-T*.22))-.5)*.07;

  // eyes: hollows that do not quite stay put, with their own glints
  vec3 dk = vec3(1.); float glint = 0.;
  if(u_eyes > 0.){
    for(float d=-1.; d<2.; d+=2.){
      vec2 wander = vec2(vn(vec2(T*.45, d*3.+5.)), vn(vec2(d*7.+9., T*.38)))-.5;
      vec2 q = (p - vec2(.5, .42))*asp - vec2(d*.068, 0.) - wander*.022;
      float n = fbm(q*38. + T*.3);
      float hole = 1.-smoothstep(.012, .062 + .02*n, length(q*vec2(.8,1.15)));
      float deep = 1.-smoothstep(.0, .038, length(q));
      dk *= 1. - u_eyes*vec3(.86,.92,.84)*max(hole, deep);
      float run2 = smoothstep(.012,0.,abs(q.x + (vn(vec2(q.y*30.,d))-.5)*.02))*smoothstep(.02,.05,q.y)*smoothstep(.17,.04,q.y);
      dk *= 1. - u_eyes*run2*.45;
      vec2 g = q - (vec2(vn(vec2(T*.9,d+2.)), vn(vec2(d+4., T*.8)))-.5)*.034;
      glint += u_eyes*(smoothstep(.0075,.0015,length(g)) + .25*smoothstep(.025,0.,length(g)));
    }
  }

  // colour split, stronger towards the edges
  vec2 off = vec2(u_split*(.012 + .006*sin(T*1.7)*(1.-calm)), u_split*.003*sin(T*1.1)) + (p-.5)*u_split*.035 + vec2(cut*.012*u_split, 0.);
  vec3 c = vec3(tap(p+off).r, tap(p).g, tap(p-off).b);
  if(u_melt > 0.){                                       // smear along the drip
    vec3 m = c;
    for(float i=1.; i<6.; i++) m += tap(p - vec2(0., run*.11*i));
    c = mix(c, m/6., min(1., run*9.));
    float edge = vn(vec2(col*11.+.35, T*.06)) - vn(vec2(col*11.-.35, T*.06));
    c *= 1. + edge*u_melt*low*1.1;                       // wet sheen and creases
  }

  // mirror: the face folds into two of itself
  if(u_mirror > 0.){
    float ax = .5 + sin(T*.31)*.022;
    float dx = (p.x-ax)*sa;
    vec2 f = vec2(ax + (abs(dx) - .13*u_mirror + (fbm(vec2(p.y*5., T*.25))-.5)*.05)/sa, p.y);
    vec3 m = tap(f);
    vec2 f2 = vec2(2.*ax - p.x, p.y*1.02 - .012);
    m = mix(m, max(m, tap(f2)), .35*u_mirror);
    c = mix(c, m, smoothstep(0., .75, u_mirror));
    c *= 1. - u_mirror*.55*exp(-abs(dx)*90.);            // the seam
  }
  c = c*dk + glint*vec3(.85,.93,1.);
  o = vec4(c, 1.);
}`;
  // pass 2: feedback. A: now, B: previous output, C: the frame from half a second ago
  const TRAIL = HEAD + `
void main(){
  vec3 c = texture(A, uv).rgb;
  if(u_trails > 0.){
    vec2 q = (uv-.5)/(1.1 + .03*sin(T*.7)) + .5 + vec2(.045*sin(T*.43) + .035, -.012);   // it stands just beside you
    vec3 g = texture(C, q).rgb;
    g = mix(g, lum(g)*(tc*.9+.55), .6);
    c = mix(c, max(c, g*.95), u_trails*.45);
    c = mix(c, g, u_trails*.34);
    vec3 prev = texture(B, (uv-.5)*.994 + .5 + vec2(0., .0025)).rgb;
    c = mix(c, prev, decay);
  }
  o = vec4(c, 1.);
}`;
  // pass 3: grade and finish. A: feedback result (mipmapped), B: glyph atlas
  const FINAL = HEAD + `
vec3 soft_(vec2 p, float r){
  vec3 s = vec3(0); float lod = max(0., log2(r*res.y/5.));
  for(float i=0.; i<16.; i++){ float a=i*2.39996, d=sqrt((i+.5)/16.)*r;
    s += textureLod(A, p + vec2(cos(a)*res.y/res.x, sin(a))*d, lod).rgb; }
  return s/16.;
}
vec3 heat(float t){
  vec3 c = mix(vec3(.02,0.,.09), vec3(.24,.03,.55), smoothstep(0.,.25,t));
  c = mix(c, vec3(.83,.1,.42), smoothstep(.22,.48,t));
  c = mix(c, vec3(1.,.48,.04), smoothstep(.45,.68,t));
  c = mix(c, vec3(1.,.9,.25), smoothstep(.65,.85,t));
  return mix(c, vec3(1.,1.,.92), smoothstep(.85,1.,t));
}
vec3 grade(vec3 c, vec2 p){
  if(u_thermal > 0.){
    float t = lum(c)*1.25 + .2*(1.-smoothstep(.05,.55,length((p-vec2(.5,.56))*vec2(1.5,1.)))) + (fbm(p*9.+T*.2)-.5)*.1;
    c = mix(c, heat(clamp(t,0.,1.)), u_thermal);
  }
  c = mix(c, 1.-c, u_invert);
  float l = lum(c);
  vec3 toned = mix(tc*l*l*.5, mix(tc, vec3(1.), smoothstep(.55,1.,l)*.7), smoothstep(.02,.85,l)) + tc*.025;
  return mix(c, toned, u_tint*.88);
}
void main(){
  vec3 c = texture(A, uv).rgb;
  if(u_blur > 0.) c = mix(c, soft_(uv, u_blur*.035), min(1., u_blur*3.));
  if(u_warm > 0.){                       // soft skin, gentle bloom, peach light
    vec3 b = soft_(uv, .011);
    float flat_ = 1.-smoothstep(.04, .16, length(c-b));
    c = mix(c, b, u_warm*.6*flat_);
    vec3 halo = soft_(uv, .045);
    c = 1. - (1.-c)*(1.-halo*halo*.2*u_warm);
    vec3 w = pow(max(c,0.), vec3(.9,.94,.98))*vec3(1.025,1.,.955) + vec3(.02,.01,.009);
    c = mix(c, w, u_warm);
  }
  c = grade(c, vec2(uv.x, 1.-uv.y));
  if(u_glyph > 0.){
    vec2 cell = vec2(9., 14.)*px, frag = gl_FragCoord.xy;
    vec2 id = floor(frag/cell), in_ = fract(frag/cell), m = (id+.5)*cell/res;
    vec3 cc = grade(textureLod(A, m, 2.5).rgb, vec2(m.x, 1.-m.y));
    float l = lum(cc) + (lum(cc) - lum(grade(textureLod(A, m, 5.5).rgb, vec2(m.x, 1.-m.y))))*.9;  // local contrast
    l = clamp(pow(max(l,0.), .88)*1.2 - .02, 0., .999);
    float tick = floor(T*mix(3., .6, calm) + h21(id)*9.);
    float n = floor(clamp(l*12. + (h21(id+tick)-.5)*1.6, 0., 11.));
    // now and then a row of the picture is somebody's name
    float era = floor(T*.25);
    float word = step(.95, h21(vec2(id.y, era))) * step(.68, vn(vec2(id.x*.09, id.y+era)));
    if(word > 0.) n = 12. + mod(id.x, 5.);
    float a = texture(B, vec2((min(n,16.)+in_.x)/17., 1.-in_.y)).r;
    vec3 ink = mix(mix(vec3(.5,1.,.72), tc, step(.01,u_tint)), cc/max(max(cc.r,max(cc.g,cc.b)),.2), .55)*(.24+l*1.05);
    ink = mix(ink, vec3(.95,.93,.88), word*.8);
    vec3 g = c*.2 + a*max(ink, vec3(word*.6));
    c = mix(c, g, step(fbm(id*.09 + T*.12)*.7+.14, u_glyph));
  }
  float d = length((uv-.5)*vec2(min(res.x/res.y,1.)*.5+.6, 1.));
  float v = u_vignette + u_warm*.22;
  c *= 1. - min(v,1.)*smoothstep(.22, .78 - .12*u_vignette, d + (fbm(uv*3.+T*.15)-.5)*.14*u_vignette);
  if(u_grain > 0.){
    float f = floor(T*mix(24.,8.,calm));
    vec2 q = gl_FragCoord.xy/(1.4*px) + vec2(h21(vec2(f,1.)), h21(vec2(f,2.)))*311.;
    float n = vn(q)+vn(q*.5+17.)-1.;
    c += n*u_grain*.24*(1.-.6*lum(c));
    c += (vn(vec2(gl_FragCoord.x*.6, f*7.))-.5)*u_grain*.025 * step(.7, vn(vec2(gl_FragCoord.x*.02, f)));
  }
  c *= 1. - u_dark;
  o = vec4(c + (h21(gl_FragCoord.xy)-.5)/255., 1.);
}`;

  let G = null, lost = false;
  function build() {
    const sh = (type, code) => {
      const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('fx', gl.getShaderInfoLog(s));
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, `#version 300 es
out vec2 uv; void main(){ uv = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(uv*2.-1., 0, 1); }`);
    const programs = [SCENE, TRAIL, FINAL].map(code => {
      const p = gl.createProgram(), fs = sh(gl.FRAGMENT_SHADER, code), u = {};
      gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); gl.deleteShader(fs);
      for (const n of ['A', 'B', 'C', 'res', 'src', 'T', 'decay', 'px', 'calm', 'tc', ...KEYS.map(k => 'u_' + k)])
        u[n] = gl.getUniformLocation(p, n);
      return { p, u };
    });
    gl.deleteShader(vs);
    // atlas of 17 characters: a density ramp, then W R E N and a space
    const atlas = make(17 * 36, 56), a = atlas.getContext('2d');
    a.fillStyle = '#000'; a.fillRect(0, 0, atlas.width, 56);
    a.fillStyle = '#fff'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.font = 'bold 48px ui-monospace,Menlo,Consolas,monospace';
    [...' .:-~=+*x#%@WREN '].forEach((ch, i) => a.fillText(ch, i * 36 + 18, 30));
    G = { programs, vao: gl.createVertexArray(), input: tex(), atlas: tex(atlas), targets: [], w: 0, h: 0 };
  }
  function tex(image) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']])
      gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return t;
  }
  function target(w, h, mips) {
    const t = tex(), f = gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (mips) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f };
  }
  const drop = list => list.forEach(x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); });
  function allocate(w, h) {
    drop(G.targets);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    G.scene = target(w, h);
    G.ping = [target(w, h, true), target(w, h, true)];
    G.hist = Array.from({ length: 8 }, () => target(hw, hh));
    G.targets = [G.scene, ...G.ping, ...G.hist];
    Object.assign(G, { w, h, hw, hh, i: 0, hi: 0, held: 0, histAt: -1, fresh: true });
  }

  function renderGL(t, dt, calm) {
    const w = canvas.width, h = canvas.height;
    if (G.w !== w || G.h !== h) allocate(w, h);
    const [img, sw, sh] = picture(t, w / h, calm);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.input);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); G.sw = sw; G.sh = sh; }
    catch { if (!G.sw) return; } // tainted or half-ready video: keep the last frame

    const tc = api.tintColor || [1, 0.2, 0.3];
    const pass = (n, out, vw, vh, textures) => {
      const { p, u } = G.programs[n];
      gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, out); gl.viewport(0, 0, vw, vh);
      textures.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u['ABC'[i]], i); });
      for (const k of KEYS) gl.uniform1f(u['u_' + k], eff[k]);
      gl.uniform2f(u.res, w, h); gl.uniform2f(u.src, G.sw, G.sh);
      gl.uniform1f(u.T, clock); gl.uniform1f(u.calm, calm ? 1 : 0);
      gl.uniform1f(u.decay, G.fresh ? 0 : eff.trails * Math.exp(-dt / (0.05 + 0.22 * eff.trails)));
      gl.uniform1f(u.px, Math.max(1, w / (canvas.clientWidth || w)));
      gl.uniform3f(u.tc, tc[0], tc[1], tc[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gl.bindVertexArray(G.vao);
    pass(0, G.scene.f, w, h, [G.input]);
    const prev = G.ping[G.i], next = G.ping[G.i ^= 1];
    const old = G.held < 8 ? G.hist[0] : G.hist[G.hi]; // the oldest kept frame
    pass(1, next.f, w, h, [G.scene.t, prev.t, G.held ? old.t : G.scene.t]);
    if (eff.trails > 0 && (clock - G.histAt > 0.075 || !G.held)) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, G.hist[G.hi].f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, G.hw, G.hh, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      G.hi = (G.hi + 1) % 8; G.held++; G.histAt = clock;
    }
    if (eff.trails === 0) G.held = G.hi = 0;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, next.t); gl.generateMipmap(gl.TEXTURE_2D);
    pass(2, null, w, h, [next.t, G.atlas]);
    G.fresh = false;
  }

  // ---------- 2D fallback ----------
  const g2 = gl ? null : canvas.getContext('2d');
  function render2D(t, calm) {
    if (!g2) return;
    const w = canvas.width, h = canvas.height, [img, sw, sh] = picture(t, w / h, calm);
    const z = 1 + eff.zoom * 0.6 + eff.pulse * 0.05 * (0.5 + 0.5 * Math.sin(clock * (calm ? 1.3 : 5)));
    const k = Math.max(w / sw, h / sh) * z, dw = sw * k, dh = sh * k;
    const paint = (op, alpha, style) => {
      g2.globalCompositeOperation = op; g2.globalAlpha = clamp(alpha); g2.fillStyle = style;
      if (alpha > 0) g2.fillRect(0, 0, w, h);
    };
    g2.save();
    g2.globalAlpha = 1 - eff.trails * 0.85; // leftovers of earlier frames are the trails
    g2.translate(w, 0); g2.scale(-1, 1);
    try { g2.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh); } catch { /* not decodable yet */ }
    g2.restore();
    for (let i = 0; i < Math.round((eff.tear + eff.melt) * 8); i++) {
      const y = Math.abs(Math.sin(i * 91.7 + Math.floor(clock * (calm ? 1 : 7)))) * h * 0.95;
      g2.drawImage(canvas, 0, y, w, h * 0.03, Math.sin(i * 7 + clock) * w * (calm ? 0.01 : 0.05), y + eff.melt * h * 0.02, w, h * 0.03);
    }
    const tc = (api.tintColor || [1, 0.2, 0.3]).map(v => Math.round(v * 255));
    paint('soft-light', eff.warm * 0.45, '#ffb27a');
    paint('difference', Math.max(eff.invert, eff.thermal * 0.6), '#fff');
    paint('color', Math.max(eff.tint * 0.8, eff.thermal * 0.7), `rgb(${tc})`);
    const v = g2.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, '#000');
    paint('source-over', Math.max(eff.vignette, eff.warm * 0.2), v);
    paint('source-over', eff.dark, '#000');
    g2.globalAlpha = 1; g2.globalCompositeOperation = 'source-over';
  }

  const onLost = e => { e.preventDefault(); lost = true; G = null; };
  const onRestored = () => { if (!dead) { lost = false; build(); } };
  if (gl) {
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    lost = gl.isContextLost();
    if (!lost) build();
  }

  api = {
    look,
    tintColor: [1, 0.23, 0.36],
    setSource(el) { source = el || null; if (G) { G.held = G.hi = 0; G.fresh = true; G.sw = 0; } },
    frame(timeMs, calm) {
      if (dead) return;
      const dt = first ? 0.016 : Math.min(0.1, Math.max(0, (timeMs - last) / 1000));
      last = timeMs; clock += dt; // own clock, so big time values keep shader precision
      if (clock > 3600) clock -= 3600;
      for (const k of KEYS) {
        const goal = clamp(look[k]), max = dt * (calm ? 0.7 : 4);
        eff[k] = !first && SLOW.includes(k) ? eff[k] + Math.max(-max, Math.min(max, goal - eff[k])) : goal;
      }
      first = false;
      resize();
      if (!gl) render2D(clock, calm);
      else if (!lost && G) renderGL(clock, dt, !!calm);
    },
    snapshot(maxSide = 640) {
      const k = Math.min(1, maxSide / Math.max(canvas.width, canvas.height, 1));
      const c = make(Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k)));
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      return c;
    },
    destroy() {
      dead = true; source = null;
      if (!gl) return;
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (!G) return;
      drop(G.targets);
      gl.deleteTexture(G.input); gl.deleteTexture(G.atlas); gl.deleteVertexArray(G.vao);
      G.programs.forEach(x => gl.deleteProgram(x.p));
      G = null;
    },
  };
  return api;
}
