// Renderuje elka.webp (tło 9:16): świecąca „elka” na zaśnieżonym dachu auta. Path tracing SDF w WebGL2.
// node posts/cisza-reklama/gen-elka.js [próbki=400] [szerokość=1620] [plik wyjściowy]
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");
const SPP = +(process.argv[2] || 400), W = +(process.argv[3] || 1620), H = Math.round((W * 16) / 9);
const OUT = process.argv[4] || path.join(__dirname, "elka.webp");

const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 R; uniform int F; out vec4 O;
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

const vec3 SB=vec3(.83,.77,.20);
vec3 toSign(vec3 p){ p-=vec3(0.,.92,-1.1); p.xz=rot(-.34)*p.xz; return p; }
float letter(vec2 p){ p/=1.24; return min(box2(p-vec2(-.165,.0),vec2(.1,.4)),box2(p-vec2(.03,-.305),vec2(.295,.095))); }
float sign_(vec3 p){ return box(p,SB,.075); }
float grain(vec3 p){ return .007*(n3(p*15.)-.5)+.005*(n3(p*48.)-.5); }
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
float seg(vec3 p,vec3 a,vec3 b){ vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
// kabina: k = położenie na wysokości szyby (0 = dach, 1 = podszybie)
float hw(float k){ return mix(1.80,2.36,k); }
float zf(float k,float x){ return mix(-.05,1.55,k)-.055*x*x; }
float cabin(vec3 p){
  float k=clamp(-p.y/1.3,-.2,1.2);
  float d=-smin(-(abs(p.x)-hw(k))*.92,-(p.z-zf(k,p.x))*.62,.22);
  d=-smin(-d,-(p.y+.045*p.x*p.x),.26);
  return max(d,-p.z-1.4);
}
float hoodH(vec3 p){
  float z=max(p.z-1.5,0.), h=-1.30-.075*z-.012*z*z-.035*p.x*p.x;
  h+=.07*(n3(vec3(p.x*.8,0.,p.z*.8)+9.)-.5)+.03*(n3(vec3(p.x*2.4,1.,p.z*2.4))-.5);
  h+=.23*exp(-z*2.6)*(.45+.9*n3(vec3(p.x*1.5,5.,0.)));
  return h;
}
float snow(vec3 p,vec3 q){
  float y=p.y+.045*p.x*p.x;
  // dach
  float fd=length(max(abs(q.xz)-SB.xz,0.));
  float up=.10*exp(-fd*fd*9.)*(.6+.8*n3(vec3(p.xz*2.4,2.)))+.05*(n3(vec3(p.x*1.5,0.,0.))-.5);
  float lip=.07*(n3(vec3(p.x*2.2,7.,0.))-.4)*smoothstep(-.7,.05,p.z);
  float d=box(vec3(p.x,y-.05-up*.5+lip*.6,p.z+.93),vec3(1.80,.19+up*.5+lip*.6,.97),.17)*.6;
  // czapa na znaku
  vec3 c=q-vec3(0.,SB.y+.05,0.); float sag=.05*(n3(vec3(q.x*4.,3.,q.z*3.))-.35);
  d=min(d,box(c+vec3(0,sag,0),vec3(SB.x+.012,.13+.05*cos(q.x*1.9-.5),SB.z+.03),.11)*.8);
  // maska i błotniki
  float ho=max((p.y-hoodH(p))*.8,max(abs(p.x)-2.72,.75-p.z)); ho=-smin(-ho,-(abs(p.x)-2.72),.3);
  d=min(d,ho);
  // lusterka
  vec3 m=vec3(abs(p.x),p.yz)-vec3(2.66,-.70,1.15);
  d=min(d,ell(m-vec3(0.,.17,0.),vec3(.27,.12,.17))*.8);
  if(d<.07) d+=grain(p);
  return d;
}
int M;
float map(vec3 p){
  vec3 q=toSign(p); float d=snow(p,q),e=sign_(q); M=1; if(e<d){ d=e; M=2; }
  e=cabin(p)*.8; if(e<d){ d=e; M=3; }
  vec3 m=vec3(abs(p.x),p.yz)-vec3(2.66,-.70,1.15);
  e=min(box(m,vec3(.27,.19,.15),.12),seg(m,vec3(-.1,-.1,0.),vec3(-.5,-.28,.1))-.05); if(e<d){ d=e; M=4; }
  if(p.y<-.6&&p.z>.6){                                                 // wycieraczki
    vec3 a=vec3(-1.55,-1.18,1.50),b=vec3(-.35,-.86,1.12),a2=vec3(.10,-1.18,1.62),b2=vec3(1.30,-.86,1.05);
    e=min(seg(p,a,b),seg(p,a2,b2))-.022; if(e<d){ d=e; M=5; }
  }
  return d;
}
vec3 nrm(vec3 p){ vec2 e=vec2(.0015,-.0015); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
float march(vec3 o,vec3 d,float mx){ float t=.003; for(int i=0;i<150;i++){ float h=map(o+d*t); if(h<.0007) return t; t+=h; if(t>mx) break; } return -1.; }
const vec3 L=normalize(vec3(.90,.36,.02));                          // latarnia z prawej
vec3 env(vec3 d){
  vec3 c=mix(vec3(.30,.31,.56),vec3(.17,.19,.47),smoothstep(0.,.8,d.y));
  c+=vec3(.40,.42,.62)*smoothstep(.2,1.,dot(d,normalize(vec3(-.6,.7,.5))));
  return d.y<-.05?vec3(.22,.2,.42):c;
}
vec3 sky(vec2 uv){                                                   // widoczne tło: zmierzch i nieostre światła ulicy
  float y=uv.y; vec3 c=mix(vec3(.070,.056,.235),vec3(.017,.012,.082),smoothstep(-.10,.40,y)); c=mix(c,vec3(.010,.007,.045),smoothstep(.35,.9,y));
  c+=vec3(.055,.028,.062)*exp(-pow((y+.05)/.13,2.));
  vec4 b[9]=vec4[9](vec4(-.455,.055,.036,.5),vec4(-.385,.015,.027,.8),vec4(-.325,.052,.018,.5),vec4(.335,.025,.028,.6),vec4(.41,.065,.040,.55),
    vec4(.475,.01,.026,.8),vec4(-.485,-.03,.024,.5),vec4(.36,-.035,.018,.5),vec4(-.40,-.05,.016,.5));
  for(int i=0;i<9;i++){ float r=length(uv-b[i].xy); float k=smoothstep(b[i].z,b[i].z*.86,r)*(.75+.35*smoothstep(b[i].z*.6,b[i].z*.95,r));
    c+=k*b[i].w*(i%4==3?vec3(.40,.38,.80):vec3(1.,.46,.13))*.62; }
  return c;
}
vec3 cosd(vec3 n){ float a=rnd()*6.28318,z=rnd()*2.-1.; return normalize(n+vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)*.999); }
void main(){
  s=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(F)*26699u|1u; rnd();rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5*R)/R.x;
  vec3 ro=vec3(.0,1.0,11.),ta=vec3(0.,1.,0.),f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 d=normalize(f*1.71+r*uv.x+u*(uv.y+.001)),o=ro,T=vec3(1),C=vec3(0);
  float fa=rnd()*6.28318,fr0=sqrt(rnd())*.05; vec3 fp=ro+d*(11.7/dot(d,f)); o+=(r*cos(fa)+u*sin(fa))*fr0; d=normalize(fp-o);
  for(int b=0;b<5;b++){
    float t=march(o,d,18.);
    if(t<0.){ C+=T*(b==0?sky(uv):env(d)); break; }
    vec3 p=o+d*t; map(p); int m=M; vec3 n=nrm(p),q=toSign(p),al=vec3(.90,.91,.95);
    o=p+n*.005;
    if(m==2){
      vec3 e=vec3(0); al=vec3(.03,.07,.42);
      if(abs(q.z)>SB.z-.03&&max(abs(q.x)-SB.x,abs(q.y)-SB.y)<-.05){
        float l=letter(vec2(q.z>0.?q.x:-q.x,q.y)); float k=smoothstep(.004,-.004,l);
        float fall=.80+.35*exp(-dot(q.xy,q.xy)*2.2);
        e=mix(vec3(.018,.085,.80)*fall,vec3(1.,1.,1.08)*(b==0?1.75:3.4),k); al=mix(al,vec3(.8),k);
      } else e=vec3(.008,.035,.33);
      C+=T*e;
      float fr=.04+.96*pow(1.-max(dot(n,-d),0.),5.);
      if(rnd()<fr){ d=normalize(reflect(d,n)+(cosd(n)-n)*.06); continue; }
    }
    if(m>=3){
      float k=clamp(-p.y/1.3,0.,1.); float ex=hw(k)-.17-abs(p.x), ey=min(-p.y-.20,1.3+p.y);
      bool glass=m==3&&n.z>.3&&ex>0.&&ey>-.05; al=m==5?vec3(.012):vec3(.10,.055,.33); float rf=.04;
      if(m==3&&!glass&&n.z>.3&&ex>-.05) al=vec3(.010);
      if(glass){ al=vec3(.010,.009,.022); rf=.07;                       // szron przy krawędziach szyby
        float fz=smoothstep(.34,.0,min(ex*.8,1.08+p.y)+.30*(n3(p*6.)-.5)+.16*(n3(p*23.)-.5)); al=mix(al,vec3(.55,.56,.68),fz*.75); rf*=1.-fz; }
      float fr=rf+(1.-rf)*pow(1.-max(dot(n,-d),0.),5.);
      if(rnd()<fr){ d=reflect(d,n); continue; }
    }
    T*=al;
    float a=rnd()*6.28318,w=sqrt(rnd())*.16; vec3 lx=normalize(cross(L,vec3(0,1,0))),ly=cross(lx,L),l=normalize(L+lx*cos(a)*w+ly*sin(a)*w);
    float nl=max((dot(n,l)+(m==1?.12:0.))/1.12,0.);
    if(nl>0.&&march(o,l,8.)<0.) C+=T*nl*vec3(1.12,.80,.56);
    d=cosd(n);
  }
  O=vec4(min(C,vec3(6.)),1.);
}`;

(async () => {
  const chrome = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
  const page = await browser.newPage();
  const url = await page.evaluate(async (FRAG, W, H, SPP) => {
    const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
    const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true });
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
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
    const px = new Float32Array(4), B = 6; // paski, żeby pojedyncze zlecenie GPU było krótkie
    for (let i = 0; i < SPP; i++) {
      gl.uniform1i(uF, i + 1);
      for (let b = 0; b < B; b++) { const y = Math.floor(H * b / B); gl.scissor(0, y, W, Math.floor(H * (b + 1) / B) - y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
      if (i % 4 === 3) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); await new Promise((r) => setTimeout(r)); }
    }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const q = prog(`#version 300 es
precision highp float; uniform sampler2D T; uniform float N; out vec4 O;
void main(){ vec3 c=texelFetch(T,ivec2(gl_FragCoord.xy),0).rgb/N; c*=1.06; c=c*(1.+c/9.)/(1.+c*.45); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.38); O=vec4(c,1.); }`);
    gl.useProgram(q); gl.uniform1f(gl.getUniformLocation(q, "N"), SPP); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Poświata znaku, padający śnieg i delikatne ziarno (ziarno usuwa pasy na gradiencie nieba)
    const out = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = out.getContext("2d"), k = W / 1080;
    g.drawImage(cv, 0, 0);
    let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.globalCompositeOperation = "screen";
    const glow = g.createRadialGradient(540 * k, 925 * k, 90 * k, 540 * k, 925 * k, 430 * k);
    glow.addColorStop(0, "rgba(60,90,255,.34)"); glow.addColorStop(.45, "rgba(50,70,230,.12)"); glow.addColorStop(1, "rgba(40,50,200,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 190; i++) {
      const x = R() * W, y = R() * H, z = R(), text = (y > 330 * k && y < 770 * k) || (y > 1415 * k && y < 1575 * k);
      if (text) { R(); R(); continue; } // bez płatków za tekstem
      const r = (z > .95 ? 8 + R() * 9 : 1.3 + z * 2.7) * k, a = z > .95 ? .16 : .25 + R() * .45;
      const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(235,230,255,${a})`); f.addColorStop(.45, `rgba(235,230,255,${a * .8})`); f.addColorStop(1, "rgba(235,230,255,0)");
      g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const im = g.getImageData(0, 0, W, H), D = im.data;
    for (let i = 0; i < D.length; i += 4) { const e = (R() + R() - 1) * 3.2; D[i] += e; D[i + 1] += e; D[i + 2] += e; }
    g.putImageData(im, 0, 0);
    return out.toDataURL("image/webp", 0.9);
  }, FRAG, W, H, SPP);
  fs.writeFileSync(OUT, Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
  console.log("Zapisano", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
