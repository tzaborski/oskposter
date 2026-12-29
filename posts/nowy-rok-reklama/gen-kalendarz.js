// Renderuje warstwy animacji (9:16): kartka „1 stycznia 2027” w śniegu. Path tracing SDF w WebGL2.
//   niebo.webp        tło ze światłami miasta
//   kalendarz.webp    scena z przezroczystym niebem
//   blysk-zloty.webp, blysk-liliowy.webp   samo światło fajerwerków z lewej / z prawej (dodawane w rytm wybuchów)
// Fajerwerki i śnieg rysuje ad.html.
// node posts/nowy-rok-reklama/gen-kalendarz.js [próbki=220] [szerokość=1620] [folder wyjściowy]
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");
const SPP = +(process.argv[2] || 220), W = +(process.argv[3] || 1620), H = Math.round((W * 16) / 9);
const OUT = process.argv[4] || __dirname;

const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 R; uniform int F; uniform sampler2D PG; uniform vec3 LV; out vec4 O;
uint s;
float rnd(){ s=s*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return float((w>>22u)^w)/4294967296.; }
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
mat2 rot(float a){ float c=cos(a),d=sin(a); return mat2(c,-d,d,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float box2(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }

const vec3 CB=vec3(.80,.86,.10);                                       // połowa wymiarów kalendarza
vec3 toCal(vec3 p){ p-=vec3(.02,.76,0.); p.xz=rot(-.30)*p.xz; p.yz=rot(-.10)*p.yz; p.xy=rot(-.07)*p.xy; return p; }
float grain(vec3 p){ return .007*(n3(p*15.)-.5)+.005*(n3(p*48.)-.5); }
float curl(vec2 q){ float a=max((q.x-q.y)*.7071-.80,0.); return .55*a*a+.02*smoothstep(-.4,-.9,q.y); }  // odgięty prawy dolny róg
float sheet(vec3 q){ float z=q.z-CB.z-.014-curl(q.xy); vec2 e=abs(q.xy)-CB.xy; return max(max(e.x,e.y),abs(z)-.006)*.62; }
float rings(vec3 q){ vec3 c=vec3(abs(q.x)-.44,q.y-CB.y,q.z); return length(vec2(length(c.yz)-.175,c.x))-.030; }
float ground(vec3 p,vec3 q){
  float h=-.02*p.x*p.x-.06*max(-p.z-1.6,0.)*max(-p.z-1.6,0.);
  h+=.20*(n3(vec3(p.x*.7,0.,p.z*.7)+2.)-.5)+.05*(n3(vec3(p.x*2.3,1.,p.z*2.3))-.5);
  float fd=length(max(abs(q.xz)-CB.xz,0.));
  h+=(.17+.13*smoothstep(.1,-.8,q.x))*exp(-fd*fd*7.)*(.55+.9*n3(vec3(p.xz*2.6,2.)));
  return h;
}
float snow(vec3 p,vec3 q){
  float d=(p.y-ground(p,q))*.42;
  float dip=.055*exp(-pow((abs(q.x)-.44)/.10,2.)),b=.045*(n3(vec3(q.x*4.,3.,q.z*3.))-.4);
  d=min(d,box(q-vec3(-.02,CB.y+.035-dip*.5+b,.0),vec3(CB.x-.005,.075-dip*.5+.03*cos(q.x*2.4+.6),CB.z+.035),.072)*.7);
  if(d<.07) d+=grain(p);
  return d;
}
int M;
float map(vec3 p){
  vec3 q=toCal(p); float d=snow(p,q),e; M=1;
  e=box(q,CB,.012); if(e<d){ d=e; M=2; }
  e=sheet(q); if(e<d){ d=e; M=3; }
  e=rings(q); if(e<d){ d=e; M=4; }
  return d;
}
vec3 nrm(vec3 p){ vec2 e=vec2(.0015,-.0015); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
float march(vec3 o,vec3 d,float mx){ float t=.003; for(int i=0;i<230;i++){ float h=map(o+d*t); if(h<.0007) return t; t+=h; if(t>mx) return -1.; } return t; }
const vec3 L1=normalize(vec3(-.80,.50,.42)),L2=normalize(vec3(.92,.40,-.10));   // błysk złoty z lewej, liliowy z prawej
vec3 env(vec3 d){
  vec3 c=mix(vec3(.19,.18,.38),vec3(.10,.10,.30),smoothstep(0.,.8,d.y));
  c+=vec3(.46,.44,.60)*smoothstep(.1,1.,dot(d,normalize(vec3(-.25,.6,.75))));
  return d.y<-.05?vec3(.22,.2,.42):c;
}
vec3 cosd(vec3 n){ float a=rnd()*6.28318,z=rnd()*2.-1.; return normalize(n+vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)*.999); }
void main(){
  s=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(F)*26699u|1u; rnd();rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5*R)/R.x;
  vec3 ro=vec3(.0,1.0,9.),ta=vec3(0.,1.,0.),f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 d=normalize(f*2.24+r*uv.x+u*(uv.y+.066)),o=ro,T=vec3(1),C=vec3(0); float A=1.;
  float fa=rnd()*6.28318,fr0=sqrt(rnd())*.045; vec3 fp=ro+d*(8.85/dot(d,f)); o+=(r*cos(fa)+u*sin(fa))*fr0; d=normalize(fp-o);
  for(int b=0;b<5;b++){
    float t=march(o,d,18.);
    if(t<0.){ if(b==0) A=0.; else C+=T*env(d)*LV.x; break; }
    vec3 p=o+d*t; map(p); int m=M; vec3 n=nrm(p),q=toCal(p),al=vec3(.90,.91,.95);
    o=p+n*.005;
    if(m==2){ al=vec3(.74,.72,.78)*(.72+.28*step(.35,fract(q.z*46.)));                  // blok kartek
      if(q.y>CB.y-.40) al*=vec3(.42,.28,.86); }
    if(m==3){
      al=vec3(.88,.87,.90);
      if(n.z>0.||dot(n,-d)>0.) al=pow(textureLod(PG,vec2(q.x/CB.x*.5+.5,.5-q.y/CB.y*.5),0.).rgb,vec3(2.2))*1.28;
      float ed=min(CB.x-abs(q.x),q.y+CB.y-.12);                                          // drobny śnieg przyklejony do kartki
      float fz=smoothstep(.10,.0,ed+.24*(n3(q*7.)-.35)+.10*(n3(q*31.)-.5)); al=mix(al,vec3(.90,.91,.95),fz*.9);
    }
    if(m==4){ T*=vec3(.90,.88,.93); d=normalize(reflect(d,n)+(cosd(n)-n)*.12); continue; }
    T*=al;
    for(int j=0;j<2;j++){
      vec3 L=j==0?L1:L2; float a=rnd()*6.28318,w=sqrt(rnd())*.16; vec3 lx=normalize(cross(L,vec3(0,1,0))),ly=cross(lx,L),l=normalize(L+lx*cos(a)*w+ly*sin(a)*w);
      float nl=max((dot(n,l)+(m==1?.12:0.))/1.12,0.);
      if(nl>0.&&march(o,l,8.)<0.) C+=T*nl*(j==0?LV.y*vec3(.70,.53,.36):LV.z*vec3(.30,.19,.66));
    }
    d=cosd(n);
  }
  O=vec4(min(C,vec3(6.))*A,A);
}`;

(async () => {
  const chrome = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
  const page = await browser.newPage();
  const FONTS = ["SemiBold", "Bold"].map((n) => fs.readFileSync(path.join(__dirname, `../../assets/fonts/InterDisplay-${n}.ttf`)).toString("base64"));
  const urls = await page.evaluate(async (FRAG, W, H, SPP, FONT) => {
    // Kartka kalendarza jako tekstura
    for (const [i, w] of [[0, "600"], [1, "700"]]) document.fonts.add(await new FontFace("ID", `url(data:font/ttf;base64,${FONT[i]})`, { weight: w }).load());
    const pg = Object.assign(document.createElement("canvas"), { width: 1200, height: 1290 }), c = pg.getContext("2d");
    c.fillStyle = "#fbfaff"; c.fillRect(0, 0, 1200, 1290); c.fillStyle = "#6d47c7"; c.fillRect(0, 0, 1200, 292);
    c.fillStyle = "#1c0f42"; for (const x of [270, 930]) { c.beginPath(); c.arc(x, 100, 38, 0, 7); c.fill(); }
    c.textAlign = "center"; c.fillStyle = "#fff"; c.font = "600 96px ID"; c.letterSpacing = "-2px"; c.fillText("piątek", 600, 228);
    c.fillStyle = "#17123a"; c.font = "700 610px ID"; c.letterSpacing = "0px"; c.fillText("1", 585, 768);
    c.font = "600 146px ID"; c.letterSpacing = "-5px"; c.fillText("stycznia 2027", 600, 948);
    const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_float_blend");
    const prog = (fs) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);gl_Position=vec4(p,0,1);}"], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    };
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const p = prog(FRAG); gl.useProgram(p); gl.viewport(0, 0, W, H);
    gl.uniform2f(gl.getUniformLocation(p, "R"), W, H); const uF = gl.getUniformLocation(p, "F");
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pg); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(p, "PG"), 1); gl.activeTexture(gl.TEXTURE0);
    const uLV = gl.getUniformLocation(p, "LV"), px = new Float32Array(4), B = 6; // paski, żeby pojedyncze zlecenie GPU było krótkie
    let q;
    // lv = siła: otoczenie, błysk z lewej, błysk z prawej
    const render = async (lv, SPP, width) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(p); gl.uniform3f(uLV, ...lv);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < SPP; i++) {
      gl.uniform1i(uF, i + 1);
      for (let b = 0; b < B; b++) { const y = Math.floor(H * b / B); gl.scissor(0, y, W, Math.floor(H * (b + 1) / B) - y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
      if (i % 4 === 3) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); await new Promise((r) => setTimeout(r)); }
    }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    q ??= prog(`#version 300 es
precision highp float; uniform sampler2D T; uniform float N; out vec4 O;
void main(){ vec4 a=texelFetch(T,ivec2(gl_FragCoord.xy),0)/N; vec3 c=a.a>0.?a.rgb/a.a:vec3(0); c*=1.06; c=c*(1.+c/9.)/(1.+c*.45); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.38); O=vec4(c,a.a); }`);
    gl.useProgram(q); gl.uniform1f(gl.getUniformLocation(q, "N"), SPP); gl.drawArrays(gl.TRIANGLES, 0, 3);

    const o = Object.assign(document.createElement("canvas"), { width, height: Math.round(width * 16 / 9) }), g = o.getContext("2d");
    g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, 0, o.width, o.height);
    return o.toDataURL("image/webp", 0.9);
    };

    // Niebo ze światłami miasta; ziarno usuwa pasy na gradiencie
    const night = () => {
      const o = Object.assign(document.createElement("canvas"), { width: 1080, height: 1920 }), g = o.getContext("2d");
      let seed = 23; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const sky = g.createLinearGradient(0, 0, 0, 1300);
      for (const [s, c] of [[0, "#0b0822"], [.42, "#15103a"], [.72, "#2c2166"], [1, "#4b3a92"]]) sky.addColorStop(s, c);
      g.fillStyle = sky; g.fillRect(0, 0, 1080, 1920); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 46; i++) {
        const x = R() * 1080, y = 1212 + R() * 34, r = 5 + R() * 11, c = R() > .3 ? "255,164,66" : "150,112,255", a = .22 + R() * .4, f = g.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(.4, `rgba(${c},${a * .35})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      const im = g.getImageData(0, 0, 1080, 1920), D = im.data;
      for (let i = 0; i < D.length; i += 4) { const e = (R() + R() - 1) * 3.2; D[i] += e; D[i + 1] += e; D[i + 2] += e; }
      g.putImageData(im, 0, 0);
      return o.toDataURL("image/webp", 0.92);
    };
    const light = Math.ceil(SPP * .4);
    return {
      "kalendarz.webp": await render([1, .62, .62], SPP, W),
      "blysk-zloty.webp": await render([0, 1, 0], light, 1080),
      "blysk-liliowy.webp": await render([0, 0, 1], light, 1080),
      "niebo.webp": night(),
    };
  }, FRAG, W, H, SPP, FONTS);
  for (const [name, url] of Object.entries(urls)) fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
  console.log("Zapisano", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
