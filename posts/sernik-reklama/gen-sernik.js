// Renderuje sernik.png (przezroczyste tło): path tracing sceny SDF w WebGL2, bez zewnętrznych modeli i zdjęć.
// node posts/sernik-reklama/gen-sernik.js [próbki=400] [szerokość=1900] [plik wyjściowy]
// potem: cwebp -q 88 -alpha_q 95 sernik.png -o sernik.webp (post używa pliku webp)
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");
const SPP = +(process.argv[2] || 400), W = +(process.argv[3] || 1900), H = Math.round(W * 0.72);
const OUT = process.argv[4] || path.join(__dirname, "sernik.png");

const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 R; uniform int F; out vec4 O;
uint s;
float rnd(){ s=s*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return float((w>>22u)^w)/4294967296.; }
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return n3(p)*.5+n3(p*2.1+3.)*.27+n3(p*4.3+7.)*.15+n3(p*8.7)*.08; }
mat2 rot(float a){ float c=cos(a),d=sin(a); return mat2(c,-d,d,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }

const vec3 HB=vec3(1.3,.56,.74);           // połowa wymiarów kawałka
vec3 toCake(vec3 p){ p-=vec3(-.12,.05,-.2); p.xz=rot(.52)*p.xz; p.y-=HB.y; return p; }
float bite(vec3 p){                          // odkrojony widelcem róg
  vec3 q=p-vec3(1.42,.0,.95); q.xz=rot(-.62)*q.xz; q.xy=rot(.13)*q.xy;
  return box(q,vec3(.62,1.6,1.15),.12)+.075*(fbm(p*5.)-.5)+.03*(n3(p*19.)-.5);
}
float cake(vec3 p){
  float d=box(p,HB,.05);
  if(d>.25) return d;
  float low=smoothstep(-.33,-.37,p.y);
  d+=(fbm(p*7.)-.5)*mix(.03,.06,low)+(n3(p*30.)-.5)*mix(.006,.022,low);
  return max(d,-bite(p));
}
float lattice(vec3 p){
  float u=(p.x+p.z)*.7071,v=(p.x-p.z)*.7071,k=.46;
  float a=abs(mod(u+.1,k)-k*.5),b=abs(mod(v+.18,k)-k*.5);
  float y=p.y-HB.y;
  float w=.012*(n3(p*6.)-.5);
  float d=min(length(vec2(a,(y+.01)*1.25))-.088, length(vec2(b,(y-.035)*1.25))-.088)+w+(n3(p*26.)-.5)*.014;
  d=max(d,max(abs(p.x)-HB.x-.012,abs(p.z)-HB.z-.012));
  return max(d,-bite(p))*.8;
}
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
float raisins(vec3 p){
  float z=HB.z,x=HB.x,d=1e3;
  d=min(d,ell(p-vec3(-.95,.12,z-.02),vec3(.1,.075,.07)));
  d=min(d,ell(p-vec3(-.48,-.15,z-.02),vec3(.085,.07,.07)));
  d=min(d,ell(p-vec3(-.12,.2,z-.02),vec3(.095,.065,.07)));
  d=min(d,ell(p-vec3(.2,-.12,z-.03),vec3(.075,.085,.07)));
  d=min(d,ell(p-vec3(-.72,.31,z-.03),vec3(.07,.055,.06)));
  d=min(d,ell(p-vec3(x-.02,.05,-.42),vec3(.07,.075,.1)));
  d=min(d,ell(p-vec3(.93,-.08,.13),vec3(.09,.075,.09)));
  d=min(d,ell(p-vec3(.72,.22,.36),vec3(.08,.07,.08)));
  return d+(n3(p*24.)-.5)*.022;
}
float plate(vec3 p){
  float r=length(p.xz),h=.27*smoothstep(1.62,2.55,r)-.02*smoothstep(1.66,1.56,r);
  vec2 q=vec2(max(r-2.5,0.),max(abs(p.y-h)-.012,0.));
  return (length(q)-.03)*.8;
}
float crumbs(vec3 p){
  float d=1e3;
  vec4 c[11]=vec4[11](vec4(1.25,.05,.75,.07),vec4(1.02,.04,1.02,.045),vec4(1.47,.04,.56,.04),vec4(.72,.04,1.2,.035),vec4(1.35,.03,1.02,.028),
    vec4(.95,.03,1.3,.025),vec4(1.62,.05,.86,.035),vec4(-.5,.035,1.33,.035),vec4(-.85,.03,1.18,.025),vec4(.3,.03,1.42,.028),vec4(1.12,.03,.55,.03));
  for(int i=0;i<11;i++) d=min(d,length((p-c[i].xyz)*vec3(1,1.2,1))-c[i].w);
  return (d+(n3(p*28.)-.5)*.03)*.75;
}
float fork(vec3 p){                         // leży na talerzu, trzonek opiera się o rant
  p-=vec3(.62,.09,.98); p.xz=rot(.93)*p.xz; p.xy=rot(.195)*p.xy;
  float x=p.x; if(x<-.5||x>3.4) return max(length(p-vec3(1.4,0,0))-1.75,.1);
  p.y-=-.05*sin(clamp(x/1.25,0.,1.)*3.14159)+.05*sin(clamp((x-1.25)/2.,0.,1.)*3.14159);
  float d=1e3;
  for(int i=0;i<4;i++){ float z=(float(i)-1.5)*.115; float t=clamp(x,0.,.78);
    d=min(d,length(vec3(x-t,p.y*1.15,p.z-z))-mix(.014,.034,t/.78)); }
  float w=x<1.25?mix(.21,.05,smoothstep(.82,1.25,x)):mix(.05,.125,smoothstep(1.4,3.,x));
  float hd=box(vec3(x-1.96,p.y,0.),vec3(1.26,.026,1.),.02);
  hd=max(hd,abs(p.z)-w); 
  return smin(d,hd,.05)*.75;
}
int M; 
float map(vec3 p){
  vec3 c=toCake(p); float d=plate(p),e; M=1;
  float bb=box(c,HB+.12,.0);
  if(bb<.15){ e=cake(c)*.8; if(e<d){d=e;M=2;} e=lattice(c); if(e<d){d=e;M=3;} e=raisins(c)*.7; if(e<d){d=e;M=4;} }
  else d=min(d,bb);
  if(p.y<.25){ e=crumbs(p); if(e<d){d=e;M=3;} }
  e=fork(p); if(e<d){d=e;M=5;}
  return d;
}
vec3 nrm(vec3 p){ vec2 e=vec2(.0012,-.0012); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
float march(vec3 o,vec3 d,float mx){ float t=.002; for(int i=0;i<170;i++){ float h=map(o+d*t); if(h<.0006) return t; t+=h; if(t>mx) break; } return -1.; }
const vec3 L=normalize(vec3(-.62,.78,.42));
vec3 env(vec3 d){
  vec3 c=mix(vec3(.30,.24,.46),vec3(.92,.9,1.),smoothstep(-.1,.9,d.y));
  c+=vec3(2.6,2.4,2.1)*smoothstep(.80,.93,dot(d,normalize(vec3(.75,.55,-.25))));   // miękkie światło z prawej
  c+=vec3(1.5)*smoothstep(.75,.9,dot(d,L));
  if(d.y<0.) c=mix(c,vec3(.19,.10,.44),smoothstep(0.,-.12,d.y));                      // odbicie fioletowego tła
  return c;
}
vec3 cosd(vec3 n){ float a=rnd()*6.28318,z=rnd()*2.-1.; return normalize(n+vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)*.999); }
void main(){
  s=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(F)*26699u|1u; rnd();rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5*R)/R.x;
  vec3 ro=vec3(.45,5.6,10.2),ta=vec3(.42,.36,.12),f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 d=normalize(f*1.86+r*uv.x+u*uv.y),o=ro,T=vec3(1),C=vec3(0); float A=1.;
  for(int b=0;b<5;b++){
    float t=march(o,d,22.);
    if(t<0.){ if(b==0) A=0.; else C+=T*env(d); break; }
    vec3 p=o+d*t; map(p); int m=M; vec3 n=nrm(p); vec3 c=toCake(p),al=vec3(.86,.85,.87); float rough=.02,F0=.04; bool metal=false;
    if(m==1){ float q=length(p.xz); al=mix(al,vec3(.42,.27,.78),smoothstep(2.37,2.385,q)*smoothstep(2.465,2.45,q)); }
    if(m==2){
      float y=c.y+(fbm(c*4.)-.5)*.06; float inner=smoothstep(.02,-.02,bite(c)-.03);
      vec3 cheese=mix(vec3(.95,.68,.24),vec3(.98,.80,.40),fbm(c*5.));
      cheese*=.93+.12*n3(c*34.);
      vec3 crust=mix(vec3(.38,.17,.05),vec3(.62,.33,.12),fbm(c*11.));
      vec3 skin=mix(vec3(.66,.28,.05),vec3(.86,.48,.12),fbm(c*6.));
      al=mix(cheese,crust,smoothstep(-.325,-.35,y)); al=mix(al,skin,smoothstep(.485,.53,y));
      rough=.5;F0=.03;
    }
    if(m==3){ al=mix(vec3(.46,.18,.04),vec3(.78,.42,.12),smoothstep(.3,.7,fbm(p*9.))); rough=.42;F0=.035; }
    if((m==3||m==2)&&c.y>HB.y-.06&&n.y>.35){ float z=smoothstep(.50,.62,n3(c*46.)*.55+fbm(c*3.5)*.55)*smoothstep(.35,.85,n.y); al=mix(al,vec3(.96,.95,.95),z*.82); }
    if(m==4){ al=mix(vec3(.10,.035,.025),vec3(.24,.09,.05),n3(p*20.)); rough=.25;F0=.05; }
    if(m==5){ metal=true; al=vec3(.88,.87,.9); rough=.14; }
    vec3 v=-d; float fr=F0+(1.-F0)*pow(1.-max(dot(n,v),0.),5.);
    o=p+n*.004;
    if(metal||rnd()<fr){ vec3 g=cosd(n); d=normalize(mix(reflect(d,n),g,rough*rough+.0)); if(dot(d,n)<=0.) break; if(metal) T*=al; }
    else {
      T*=al;
      float a=rnd()*6.28318,q=sqrt(rnd())*.2; vec3 lx=normalize(cross(L,vec3(0,1,0))),ly=cross(lx,L); vec3 l=normalize(L+lx*cos(a)*q+ly*sin(a)*q);
      float nl=dot(n,l); float wrap=m==2?.18:0.; nl=max((nl+wrap)/(1.+wrap),0.);
      if(nl>0.&&march(o,l,8.)<0.) C+=T*nl*vec3(1.75,1.6,1.38);
      if(m==2) C+=T*vec3(.05,.035,.012);                                                 // namiastka rozpraszania w masie serowej
      d=cosd(n);
    }
    if(b>2){ float k=max(T.x,max(T.y,T.z)); if(rnd()>k) break; T/=k; }
  }
  O=vec4(min(C,vec3(12.))*A,A);
}`;

(async () => {
  const chrome = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
  const page = await browser.newPage();
  page.on("console", (m) => console.log(m.text()));
  const url = await page.evaluate(async (FRAG, W, H, SPP) => {
    const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_float_blend");
    const dbg = gl.getExtension("WEBGL_debug_renderer_info"); console.log(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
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
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const p = prog(FRAG); gl.useProgram(p); gl.viewport(0, 0, W, H);
    gl.uniform2f(gl.getUniformLocation(p, "R"), W, H); const uF = gl.getUniformLocation(p, "F");
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.scissor(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT);
    const px = new Float32Array(4), B = 4; // paski, żeby pojedyncze zlecenie GPU było krótkie
    for (let i = 0; i < SPP; i++) {
      gl.uniform1i(uF, i + 1);
      for (let b = 0; b < B; b++) { gl.scissor(0, Math.floor(H * b / B), W, Math.ceil(H / B) + 1 > H ? H : Math.floor(H * (b + 1) / B) - Math.floor(H * b / B)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
      if (i % 4 === 3) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); await new Promise((r) => setTimeout(r)); }
    }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const q = prog(`#version 300 es
precision highp float; uniform sampler2D T; uniform float N; out vec4 O;
void main(){ vec4 a=texelFetch(T,ivec2(gl_FragCoord.xy),0)/N; vec3 c=a.a>0.?a.rgb/a.a:vec3(0); c*=.6;
 c=(c*(1.+c/6.))/(1.+c*.62); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.14); O=vec4(clamp(c,0.,1.),a.a); }`);
    gl.useProgram(q); gl.uniform1f(gl.getUniformLocation(q, "N"), SPP); gl.drawArrays(gl.TRIANGLES, 0, 3);
    console.log("GL error:", gl.getError());
    return cv.toDataURL("image/png");
  }, FRAG, W, H, SPP);
  fs.writeFileSync(OUT, Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
  console.log("Zapisano", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
