// Shadery. SCENE rysuje obraz w siatce 2×3 punkty na znak, GLYPH dobiera do nich znak o najbliższym kształcie, DRAW składa klatkę.
const VERT=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const SCENE_FRAG=`#version 300 es
precision highp float;precision highp int;
uniform vec2 uSize,uCells;uniform int uA,uB,uBack;uniform float uMix,uTa,uTb,uT,uBeat,uOpen,uEmpty,uLand,uTurn;
uniform vec3 uRecord; // tydzień, dzień tygodnia, przesunięcie 1 stycznia
uniform sampler2D uText,uDays;
out vec4 o;
const vec3 GOLD=vec3(1.,.68,.36),LILAC=vec3(.6,.42,1.),ROSE=vec3(1.,.5,.56),ICE=vec3(.95,.92,1.),BLUE=vec3(.2,.45,1.);
const vec2 C=vec2(540.,1050.);
const float TAU=6.2831853;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash3(vec3 p){return hash(p.xy+p.z*37.17);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float inOut(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
float outQ(float x){x=1.-clamp(x,0.,1.);return 1.-x*x*x;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float disc(vec3 p,float r,float w){vec2 d=vec2(length(p.xy)-r,abs(p.z)-w);return min(max(d.x,d.y),0.)+length(max(d,0.));}
// Scena oświetlona jak telefony w rolce noworocznej: ciepłe światło z lewej, liliowe z prawej
vec3 light(vec3 n,vec3 right,vec3 toEye){
 vec3 key=normalize(-right*.75+vec3(0,.75,0)+toEye*.45),fill=normalize(right+vec3(0,.12,0)+toEye*.05);
 float rim=pow(1.-max(dot(n,toEye),0.),3.);
 return GOLD*pow(max(dot(n,key),0.),1.2)*.95+LILAC*(max(dot(n,fill),0.)*.75+rim*.55)+LILAC*.07;}

// Tabliczka „L”: u,v w -1..1, v w górę
vec3 plate(vec2 u){
 float edge=max(abs(u.x),abs(u.y));
 bool l=(u.x>-.46&&u.x<-.12&&abs(u.y)<.64)||(u.x>-.46&&u.x<.5&&u.y>-.64&&u.y<-.32);
 return l||edge>.86?ICE:BLUE*.62;}

// ---------- 0. Prezent ----------
vec2 gift(vec3 p,float lid,float drop){
 p.y+=drop;
 float d=box(p-vec3(0,.72,0),vec3(.8,.72,.8),.04);
 vec3 q=p-vec3(0,1.52+lid*2.6,0);q.xy=rot(lid*1.1)*q.xy;q.yz=rot(lid*.7)*q.yz;
 float l=box(q,vec3(.9,.15,.9),.04);
 vec3 a=q-vec3(0,.36,0);a.x=abs(a.x)-.3;a.xy=rot(-.55)*a.xy;
 vec2 ring=vec2(length(a.xy*vec2(.8,1.25))-.22,a.z);
 float bow=(length(max(abs(ring)-vec2(.035,.1),0.))-.02)*.75;
 bow=min(bow,box(q-vec3(0,.22,0),vec3(.12,.09,.13),.04));
 vec2 r=vec2(d,1.);if(l<r.x)r=vec2(l,2.);if(bow<r.x)r=vec2(bow,3.);return r;}
vec3 digits(vec2 p,float row,float yaw,float size){
 // Wysokość wiersza tekstury to 3/8 jej szerokości
 vec3 col=vec3(0);vec2 e=vec2(920.,345.)*size;
 for(int i=9;i>=0;i--){
  vec2 q=p-vec2(sin(yaw)*float(i)*5.,float(i)*2.4)*size;q.x/=max(cos(yaw),.05);
  vec2 u=q/e+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;
  float a=texture(uText,vec2(u.x,(u.y+row)*.5)).r;if(a<.5)continue;
  col=i==0?mix(vec3(1.,.92,.9),mix(GOLD,LILAC,ss(.5,.95,u.y)),ss(.12,.7,u.y)):LILAC*.24;}
 return col;}
vec3 sGift(vec2 p,float t){
 float lid=outQ((t-uOpen)/1.2),gone=inOut((t-uOpen-.1)/1.1),up=outQ((t-uOpen-.55)/1.);
 vec2 q=vec2(p.x-C.x,C.y-p.y)/400.;
 float a=.7+t*.42+.12*sin(t*2.),squash=t<uOpen?.05*sin(t*16.)*ss(uOpen-.8,uOpen,t):0.;
 vec3 ro=vec3(sin(a),.62,cos(a))*6.,at=vec3(0,.98,0),f=normalize(at-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
 vec3 rd=normalize(f*3.7+r*(q.x+squash*q.y)+u*q.y),col=vec3(0);
 float d=3.8;vec2 h=vec2(1,0);
 if(gone<1.)for(int i=0;i<70;i++){h=gift(ro+rd*d,lid,gone*3.6);if(h.x<.003||d>9.)break;d+=h.x*.85;}
 if(gone<1.&&h.x<.01){
  vec3 s=ro+rd*d;vec2 e=vec2(.004,0);float g=gone*3.6;
  vec3 n=normalize(vec3(gift(s+e.xyy,lid,g).x-gift(s-e.xyy,lid,g).x,gift(s+e.yxy,lid,g).x-gift(s-e.yxy,lid,g).x,gift(s+e.yyx,lid,g).x-gift(s-e.yyx,lid,g).x));
  vec3 w=light(n,r,-rd);
  bool ribbon=h.y>2.5||(h.y<1.5&&(abs(s.x)<.15||abs(s.z)<.15))||(h.y>1.5&&lid<.01&&(abs(s.x)<.15||abs(s.z)<.15));
  col=ribbon?max(w*1.5,vec3(.0))+GOLD*.42:w*vec3(.62,.5,.95)*.8;
  if(h.y<1.5&&n.y>.8&&lid>.02)col=vec3(1.,.78,.5);
 }
 // Światło z pudełka i iskry, które składają się w cyfry
 float glow=ss(0.,.25,t-uOpen)*(1.-ss(.8,2.,t-uOpen));
 float beam=exp(-pow(abs(q.x)/(.35+max(q.y,0.)*.5),2.))*ss(-.35,.1,q.y)*ss(1.05,.2,q.y);
 vec2 cell=floor((p+vec2(0,t*520.))/vec2(20.,32.));
 col+=GOLD*glow*beam*(.25+.75*step(.62,hash(cell)));
 if(up>0.){vec3 dg=digits(p-C-vec2(0,(1.-up)*160.),0.,.32*sin(t*1.5-1.8),mix(.25,1.,up));if(dg.x+dg.z>0.)col=dg;}
 return col;}

// ---------- 1. Elka ----------
vec2 car(vec3 p){
 float x=abs(p.x+.02)-.66;vec3 w=vec3(x,p.y-.24,abs(p.z)-.42);
 float b=box(p-vec3(0,.47,0),vec3(1.08,.23,.47),.15);
 b=max(b,-disc(vec3(w.xy,abs(p.z)-.45),.3,.14));
 vec3 q=p-vec3(-.16,.86,0);float k=mix(1.,.7,clamp((q.y+.2)/.42,0.,1.));
 float c=box(vec3(q.x/k-.04*(1.-k),q.y,q.z/mix(1.,k,.6)),vec3(.76,.23,.43),.09)*.7;
 float wh=disc(w,.235,.08);
 float s=box(p-vec3(-.12,1.31,0),vec3(.06,.23,.25),.02);
 vec2 r=vec2(b,1.);if(c<r.x)r=vec2(c,2.);if(wh<r.x)r=vec2(wh,3.);if(s<r.x)r=vec2(s,4.);return r;}
vec3 sCar(vec2 p,float t){
 vec2 q=vec2(p.x-C.x,C.y-p.y)/400.;
 float a=.42+t*.11,in0=1.-outQ(t/1.1);
 vec3 ro=vec3(sin(a)*5.4,2.05,cos(a)*5.4),at=vec3(0,.6,0),f=normalize(at-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
 vec3 rd=normalize(f*4.15+r*q.x+u*q.y),col=vec3(0),shift=vec3(-in0*5.,0,0);
 float d=3.2;vec2 h=vec2(1,0);
 for(int i=0;i<80;i++){vec3 s=ro+rd*d-shift;s.y-=.012*sin(uT*31.);h=car(s);if(h.x<.003||d>9.5)break;d+=h.x*.8;}
 if(h.x<.01){
  vec3 s=ro+rd*d-shift;s.y-=.012*sin(uT*31.);vec2 e=vec2(.004,0);
  vec3 n=normalize(vec3(car(s+e.xyy).x-car(s-e.xyy).x,car(s+e.yxy).x-car(s-e.yxy).x,car(s+e.yyx).x-car(s-e.yyx).x));
  col=light(n,r,-rd)*1.15+.05;
  if(h.y<1.5){
   if(s.x>.86&&abs(abs(s.z)-.32)<.12&&abs(s.y-.54)<.075)col=vec3(1.,.95,.82);
   else if(s.x<-.9&&abs(abs(s.z)-.33)<.1&&abs(s.y-.56)<.08)col=vec3(1.,.2,.2);
   else if(abs(s.z)>.4&&(abs(s.x+.1)<.012||abs(s.x-.52)<.012))col*=.25;
  }else if(h.y<2.5){
   bool side=abs(n.z)>.6,glass=s.y>.74&&s.y<1.;
   if(glass&&n.y<.75&&!(side&&abs(s.x+.12)<.045))col=LILAC*.14+ICE*.35*ss(.02,.0,abs(fract(s.x*.8+s.y*1.1+t*.25)-.5)-.04);
  }else if(h.y<3.5){float w=length(vec2(abs(s.x+.02)-.66,s.y-.24));float g=atan(s.y-.24,abs(s.x+.02)-.66)+uT*5.5;col=w<.15?ICE*(.35+.5*step(0.,sin(g*5.))):LILAC*.2;}
  else col=abs(n.x)>.5?plate(vec2(-sign(n.x)*s.z,s.y-1.31)/vec2(.25,.23)):ICE*.5;
 }else if(rd.y<0.){
  vec3 s=ro-rd*(ro.y/rd.y);float far=ss(3.6,1.2,length(s.xz*vec2(.62,1.)));
  float lane=ss(.05,.02,abs(abs(s.z)-1.02));
  float dash=ss(.045,.02,abs(s.z+1.9))*step(.5,fract(s.x*.6+uT*1.6));
  col=ICE*max(lane*.7,dash*.6)*far;
  vec2 v=s.xz-shift.xz;
  col+=GOLD*.6*ss(1.,1.3,v.x)*ss(3.4,1.2,v.x)*ss(.35+.22*v.x,.1,abs(abs(v.y)-.3))*(1.-in0);
  col*=1.-.9*ss(.1,-.05,rbox(v,vec2(1.05,.5),.2));
 }
 return col;}

// ---------- 2. Droga ----------
vec4 roadSign(vec2 u,int k){
 if(k==0){float r=length(u);return r>1.?vec4(0):vec4(r>.72?vec3(1.,.25,.22):ICE*(abs(u.x)<.42&&abs(u.y)<.36&&!(abs(abs(u.x)-.21)<.07&&abs(u.y)<.2)&&abs(u.x)>.04?.0:1.),1);}
 if(k==1){vec2 v=vec2(abs(u.x),-u.y);float e=max(v.x*.866-v.y*.5,v.y)-.5;return e>.1?vec4(0):vec4(e>-.12?vec3(1.,.25,.22):vec3(1.,.82,.25),1);}
 if(k==2){vec2 v=abs(u);float e=max(max(v.x,v.y),(v.x+v.y)*.7071);return e>.95?vec4(0):vec4(e>.84||(abs(u.y)<.24&&abs(u.x)<.7&&fract(u.x*3.1+.2)>.32)?ICE:vec3(1.,.2,.18),1);}
 if(k==3){float e=abs(u.x)+abs(u.y);return e>1.15?vec4(0):vec4(e>.86?ICE:vec3(1.,.8,.2),1);}
 return max(abs(u.x),abs(u.y))>.85?vec4(0):vec4(plate(vec2(u.x,-u.y)/.85),1);}
vec3 sRoad(vec2 p,float t){
 const float H=930.;float run=t*3.4;vec3 col=vec3(0);
 float bend=sin(t*.9)*90.;
 // Dni i noce: słońce i księżyc gonią się nad horyzontem
 float day=.5+t*1.9;
 if(p.y<H){
  for(int i=0;i<2;i++){float a=day+float(i)*3.14159;vec2 c=vec2(540.-cos(a)*380.,H+40.-sin(a)*165.);float r=length(p-c);
   if(i==0){float w=atan(p.y-c.y,p.x-c.x);col+=GOLD*ss(74.,68.,r)*1.1+GOLD*.6*step(84.,r)*ss(128.,118.,r)*step(.35,sin(w*10.+t*3.));}
   else col+=ICE*ss(64.,58.,r)*step(52.,length(p-c-vec2(26.,-14.)));}
  float hill=H-34.-26.*sin(p.x*.011+1.)-16.*sin(p.x*.027+t*.25);
  if(p.y>hill)col=LILAC*(.2+.55*ss(14.,0.,p.y-hill));
  else{float s=hash(floor(p/vec2(10.,16.)));col+=ICE*.55*step(.985,s)*step(690.,p.y)*max(0.,-sin(day));}
 }else{
  float h=(p.y-H)/540.,z=1.1/max(h,.008),w=h*600.+7.,x=(p.x-540.-bend*(1.-h)*(1.-h)-40.)/w+40./w;
  float fade=ss(1.12,.72,h);
  if(abs(abs(x)-1.)<.045+.01*z*.3)col=ICE;
  else if(abs(x)<.035+.004*z&&fract(z*.45+run*.45)<.5)col=GOLD;
  else if(abs(x)<1.)col=LILAC*.13;
  else col=LILAC*(fract(z*.6+run*.6)<.5?.34:.12);
  col*=fade;
 }
 for(int i=5;i>=0;i--){
  float f=fract(run/11.4+float(i)/6.),id=floor(run/11.4+float(i)/6.)*6.-float(i),z=mix(12.4,1.,f),h=1.1/z,side=mod(float(i),2.)<1.?1.:-1.;
  vec2 base=vec2(540.+bend*(1.-min(h,1.))*(1.-min(h,1.))+side*(h*600.+7.)*1.32,H+540.*h);float r=150.*h;
  vec2 c=base-vec2(0,400.*h);vec4 s=roadSign((p-c)/r,int(mod(float(i)*2.+floor(run/11.4+float(i)/6.),5.)));
  float near=ss(0.,.12,f);
  if(s.a>0.)col=s.rgb*near;else if(abs(p.x-base.x)<max(r*.07,2.5)&&p.y>c.y&&p.y<base.y&&p.y<1500.)col=ICE*.45*near;}
 return col;}

// ---------- 3. Kursanci ----------
vec3 sCrowd(vec2 p,float t){
 const vec2 T=vec2(60.,64.);vec2 g=p-vec2(0.,690.),id=floor(g/T),q=g-id*T;
 if(id.y<0.||id.y>11.||id.x<0.||id.x>17.)return vec3(0);
 float n=hash(id+3.),n2=hash(id+91.);
 vec2 u=((id+.5)*T+vec2(0.,690.)-vec2(540.,1074.))/vec2(360.,384.);
 float in0=outQ((t-n*1.25)/.35);if(in0<=0.)return vec3(0);
 float flip=clamp((t-1.9-(u.x+1.+u.y*.35)*.5)/.5,0.,1.),jump=sin(flip*3.14159)*16.+2.5*sin(uT*3.2+n*TAU);
 q.y+=jump*in0-(1.-in0)*20.;
 float head=length(q-vec2(30.,17.))-11.5,body=max(length((q-vec2(30.,66.))/vec2(25.,33.))-1.,(q.y-60.)/20.)*16.;
 if(min(head,body)>0.)return vec3(0);
 vec3 before=mix(LILAC,GOLD,step(.72,n2))*(.42+.4*n),after=before*.35;
 bool in1=max(abs(u.x),abs(u.y))<1.;
 if(in1){vec3 l=plate(vec2(u.x,-u.y));after=l.x>.5?ICE:vec3(.24,.46,1.)*.8;}
 return mix(before,after,step(.5,flip))*in0;}

// ---------- 4. Rok w słupkach: każdy słupek to jeden dzień ----------
float day(vec2 c){if(c.x<0.||c.x>52.||c.y<0.||c.y>6.)return 0.;return texelFetch(uDays,ivec2(c),0).r;}
vec3 sYear(vec2 p,float t){
 vec2 q=vec2(p.x-C.x,C.y-p.y)/400.;
 float fly=inOut(t/uLand),wk=mix(1.,uRecord.x+.5,fly),after=max(t-uLand,0.),focus=ss(0.,.6,after),near=inOut(after/2.);
 float swing=mix(.5,.95,near);
 vec3 at=vec3(wk+mix(2.2,0.,fly),mix(1.,2.1,fly),mix(3.5,uRecord.y+.5,fly));
 vec3 ro=at+vec3(-8.2*cos(swing),mix(3.9,3.,near),-8.2*sin(swing))*mix(1.05,.95,near);
 vec3 f=normalize(at-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f),rd=normalize(f*2.7+r*q.x+u*q.y),col=vec3(0);
 // Start marszu na wysokości najwyższego słupka
 float d=max(0.,(ro.y-3.4)/max(-rd.y,.001));
 if(rd.y<0.||ro.y<3.4){
  vec3 s=ro+rd*d;vec2 c=floor(s.xz),st=sign(rd.xz),inv=1./abs(rd.xz),side=(mix(c-s.xz,c+1.-s.xz,step(0.,st))*st)*inv;
  for(int i=0;i<64;i++){
   float v=day(c);bool best=c==uRecord.xy;
   if(v>0.){
    float h=.06+3.2*v*v*ss(-2.,2.5,wk+9.-c.x);
    vec3 b=vec3(.34,h*.5,.34),m=1./rd,k=ro-vec3(c.x+.5,h*.5,c.y+.5),n0=m*k,ab=abs(m)*b,t1=-n0-ab,t2=-n0+ab;
    float tn=max(max(t1.x,t1.y),t1.z),tf=min(min(t2.x,t2.y),t2.z);
    if(tn<tf&&tf>0.){
     vec3 n=-sign(rd)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz),hit=ro+rd*tn;
     float top=step(.5,n.y),shade=(abs(n.x)>.5?.2:.52)*(.2+.8*hit.y/h);
     vec3 tint=mix(LILAC,mix(ROSE,GOLD,.4),v*v*.6);
     col=top>.5?mix(tint,ICE,.3)*.85:tint*shade;
     if(best)col=mix(col,top>.5?vec3(1.,.97,.9):GOLD*(abs(n.x)>.5?.6:1.),focus);else col*=1.-.62*focus;
     col*=ss(21.,8.,tn);break;}
   }
   if(side.x<side.y){side.x+=inv.x;c.x+=st.x;}else{side.y+=inv.y;c.y+=st.y;}
   if(ro.y+rd.y*(d+min(side.x,side.y))<-.2)break;
  }}
 // Snop światła nad rekordem
 vec3 w=vec3(uRecord.x+.5,3.26,uRecord.y+.5)-ro;vec2 e=vec2(dot(w,r),dot(w,u))/dot(w,f)*2.7,g=q-e;
 if(g.y>0.)col+=GOLD*focus*(ss(.1,.0,abs(g.x))*.75+ss(.32,.0,abs(g.x))*.22)*ss(1.3*focus,.0,g.y);
 return col;}

// ---------- 5. Dziesięć elek z góry ----------
vec3 topCar(vec2 p,vec3 tint,float lit){
 float d=rbox(p,vec2(56.,112.),34.);vec3 col=vec3(0);
 if(d>0.){
  float y=-p.y-108.;
  if(lit>0.&&y>0.&&y<170.)col=GOLD*.75*lit*ss(18.+y*.22,6.,abs(abs(p.x)-34.))*ss(170.,20.,y);
  if(abs(abs(p.x)-61.)<6.&&abs(p.y+38.)<9.)col=tint*.8;
  return col;}
 col=tint*(.62+.38*ss(-40.,0.,d));
 if(abs(p.x)<42.-(p.y+70.)*.12&&p.y>-68.&&p.y<-36.)return tint*.06;
 if(abs(p.x)<36.&&p.y>66.&&p.y<88.)return tint*.06;
 if(abs(abs(p.x)-47.)<5.&&p.y>-28.&&p.y<60.)return tint*.1;
 if(p.y<-96.&&abs(abs(p.x)-34.)<14.)return vec3(1.,.95,.82);
 if(p.y>100.&&abs(abs(p.x)-34.)<14.)return vec3(1.,.2,.2);
 vec2 u=(p-vec2(0,14.))/30.;if(max(abs(u.x),abs(u.y))<1.)return plate(vec2(u.x,-u.y));
 return col;}
vec3 sWeek(vec2 p,float t){
 vec3 col=vec3(0);float e=t-uEmpty,go=max(e,0.);
 float x=abs(p.x-540.);
 if(p.y>690.&&p.y<1500.){
  float dash=step(.5,fract((p.y-t*200.)/110.)),wide=mix(1.,0.,ss(0.,.7,go));
  float lane=min(abs(mod(x,190.)-95.),1e3);if(x<480.&&lane<5.&&x<440.)col=LILAC*.5*dash*wide;
  if(abs(x-480.)<6.)col=max(col,ICE*.75*wide);
  if(abs(x-210.)<6.)col=max(col,ICE*.75*ss(.5,1.,go));
  if(x<5.)col=max(col,GOLD*.7*dash*ss(.5,1.,go));
  col*=ss(690.,760.,p.y)*ss(1500.,1430.,p.y);
 }
 float focus=ss(1.5,2.1,t)*(1.-ss(0.,.4,go));
 for(int i=0;i<10;i++){
  vec2 c=vec2(540.+(float(i%5)-2.)*190.,i<5?900.:1215.);float n=hash(vec2(float(i),7.));
  c.y+=(1.-outQ((t-.05-n*.4)/.9))*1100.+9.*sin(t*2.4+n*TAU);
  bool stay=i==1||i==8;float far=stay?0.:max(go-n*.35,0.);
  c.y-=far*far*2600.;
  if(stay)c=mix(c,vec2(i==1?435.:645.,i==1?960.:1190.)+vec2(0,9.*sin(t*2.4+n*TAU)),inOut((go-.2)/1.1));
  vec2 q=p-c;if(abs(q.x)>80.||abs(q.y)>300.||c.y<300.)continue;
  bool one=i==8;vec3 tint=mix(LILAC*.95,one?GOLD:LILAC*.42,focus);
  if(stay)tint=mix(tint,ICE,ss(0.,.6,go));
  vec3 k=topCar(q,tint,one?max(focus,ss(.2,.8,go)):ss(.2,.8,go));
  if(k.x+k.z>.001)col=max(k,rbox(q,vec2(56.,112.),34.)<0.?k:col);
  if(rbox(q,vec2(56.,112.),34.)<0.)col=k;
 }
 // Noworoczny śnieg
 if(go>0.){vec2 g=vec2(p.x+18.*sin(p.y*.01+t),p.y-t*120.)/vec2(60.,64.);vec2 id=floor(g);float n=hash(id);
  if(n>.62&&length(fract(g)-vec2(.3+.4*floor(hash(id+5.)*6.)/6.,.5))*60.<5.&&p.y>690.)col=max(col,ICE*.8*ss(0.,.8,go)*ss(1540.,1440.,p.y));}
 return col;}

// ---------- 6. Telefon: z dziesięciu terminów sześć rezerwuje kursant (złote), cztery biuro ----------
const int WHO[10]=int[10](1,0,2,3,0,4,5,0,0,6);
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
vec3 sPhone(vec2 p,float t){
 float yaw=.3*sin(t*.5-.7),in0=outQ(t/1.3);vec2 q=p-vec2(540.,1175.+(1.-in0)*640.);vec3 col=vec3(0);
 // Grubość obudowy: kilka obrysów cofniętych w głąb
 for(int i=4;i>=0;i--){
  float x=q.x-float(i)*11.*sin(yaw),X=x/(cos(yaw)-x*sin(yaw)/1700.);vec2 u=vec2(X,q.y*(1.+X*sin(yaw)/1700.));
  float d=rbox(u,vec2(270.,470.),68.);if(d>0.)continue;
  if(i>0){col=LILAC*.2;continue;}
  if(d>-13.){col=mix(GOLD,LILAC,ss(-190.,190.,u.x))*.95;continue;}
  col=LILAC*.06;
  if(rbox(u-vec2(0,-430.),vec2(58.,12.),12.)<0.)col=ICE*.34;
  if(abs(u.y+386.)<9.&&u.x>-222.&&u.x<-70.)col=ICE;
  if(abs(u.y+386.)<9.&&u.x>150.&&u.x<222.)col=LILAC*.6;
  for(int k=0;k<10;k++){
   vec2 s=u-vec2(float(k%2)*236.-118.,-316.+float(k/2)*114.);int who=WHO[k];
   float on=who==0?.9+hash(vec2(float(k),4.))*1.4:uBeat*float(8+who),e=t-on,b=rbox(s,vec2(109.,48.),20.);
   if(b<0.){
    if(b>-7.)col=LILAC*.42;
    if(e>0.){
     vec3 tint=who==0?LILAC:GOLD;float z=outQ(e/.35),v=who==0?.42:mix(1.,.82,z);
     if(rbox(s,vec2(109.,48.)*mix(.55,1.,z),20.)<0.)col=tint*v;
     if(abs(s.y+15.)<8.&&s.x>-84.&&s.x<-14.)col=ICE*(who==0?.85:1.)*z;
     if(abs(s.y-15.)<6.&&s.x>-84.&&s.x<16.)col=mix(tint,ICE,.45)*(who==0?.62:1.)*z;
     if(who>0&&min(seg(s,vec2(42.,2.),vec2(58.,18.)),seg(s,vec2(58.,18.),vec2(86.,-18.)))<7.*z)col=vec3(0.);
    }}
   // Dotknięcie palcem
   float g=e+.1;if(who>0&&g>0.&&g<.6&&abs(length(s)-g*190.)<6.)col=max(col,mix(GOLD,ICE,.4)*(1.-g/.6));
  }}
 return col;}

// ---------- 7. Grafik: 30 terminów, 17 odwołanych; pierwsze uBack z nich zajmuje ktoś inny (udział z danych) ----------
const int SLOT[30]=int[30](0,9,1,0,10,2,0,11,0,3,0,12,0,4,0,13,0,5,14,0,6,15,0,0,7,0,8,16,17,0);
vec3 slotFace(vec2 q,vec3 tint,float v){
 float d=rbox(q,vec2(82.,56.),18.);if(d>0.)return vec3(0);
 vec3 col=tint*v;
 if(abs(q.y+22.)<8.&&q.x>-60.&&q.x<14.)col=ICE*min(1.,v*1.9);
 if(abs(q.y-8.)<5.&&q.x>-60.&&q.x<44.)col=mix(tint,ICE,.4)*min(1.,v*1.5);
 return col;}
vec3 sSlots(vec2 p,float t){
 const vec2 G=vec2(182.,130.);vec3 col=vec3(0);
 for(int k=0;k<30;k++){
  vec2 id=vec2(float(k%5),float(k/5)),c=vec2(540.+(id.x-2.)*G.x,1072.+(id.y-2.5)*G.y),q=p-c;
  if(abs(q.x)>150.||q.y<-150.||q.y>420.)continue;
  float n=hash(id+17.),in0=outQ((t-(id.x+id.y)*.05)/.5);int s=SLOT[k];
  float off=s>0?1.3+n*1.3:99.,on=s>0&&s<=uBack?3.5+hash(id+3.)*1.8:99.;
  if(t<off){vec3 a=slotFace(q/mix(.6,1.,in0),LILAC,.5*in0);if(a.x+a.z>0.)col=a;continue;}
  float a=t-off;
  if(t<on){
   float d=rbox(q,vec2(82.,56.),18.);
   if(abs(d+4.)<4.5)col=max(col,ROSE*mix(1.,.26,ss(0.,.9,a)));
   // Znaki odwołanego terminu osypują się w dół
   vec2 cell=floor(q/vec2(10.,16.));float m=hash(cell+id*31.),drop=a*a*(260.+500.*m);vec2 w=q-vec2(0,drop);vec2 cw=floor(w/vec2(10.,16.));
   float mm=hash(cw+id*31.);w=q-vec2((mm-.5)*40.*a,a*a*(260.+500.*mm));
   if(a<.9&&rbox(w,vec2(80.,54.),18.)<0.)col=max(col,ROSE*(1.-a/.9)*step(a*.8,mm)*.9);
  }else{
   float z=outQ((t-on)/.35);vec3 g=slotFace(q/mix(1.7,1.,z),GOLD,mix(.3,.92,z));
   float ring=rbox(q,vec2(82.,56.),18.)-ss(0.,.5,t-on)*46.;
   if(abs(ring)<5.&&t-on<.5)col=max(col,GOLD*(1.-(t-on)/.5));
   if(g.x+g.z>0.)col=g;
  }}
 return col;}

// ---------- 8. Uśmiech ----------
vec3 sSmile(vec2 p,float t){
 vec2 q=vec2(p.x-C.x,C.y-p.y)/400.;float pop=1.-exp(-6.*t)*cos(9.*t),R=.84*max(pop,.01);
 q.y-=.03*sin(t*2.8);float r=length(q);vec3 col=vec3(0);
 if(r<R){
  vec3 n=vec3(q/R,sqrt(1.-r*r/(R*R))),m=n;
  m.xy=rot(.13*sin(t*1.4))*m.xy;m.xz=rot(-.42*sin(t*1.+.4))*m.xz;m.yz=rot(.1*sin(t*1.2))*m.yz;
  float key=max(dot(n,normalize(vec3(-.5,.62,.6))),0.);
  col=mix(mix(ROSE,GOLD,.45)*.42,vec3(1.,.72,.4),ss(.05,.85,key))*(.42+.58*key)+LILAC*.55*pow(1.-n.z,2.5);
  float blink=min(abs(t-1.9),abs(t-4.3)),open=mix(.12,1.,ss(.02,.12,blink));
  vec2 e=(vec2(abs(m.x)-.3,m.y-.24))/vec2(.095,.19*open);
  float a=length(m.xy-vec2(0,.02));
  bool mouth=a<.62&&m.y<-.12&&m.z>0.&&length(m.xy-vec2(0,.34))>.56;
  if(m.z>0.&&length(e)<1.)col=vec3(.0);
  if(mouth)col=a>.5&&m.y<-.44?ROSE*.75:vec3(0);
 }else{
  float a=atan(q.y,q.x),k=floor(a/TAU*28.),f=fract(a/TAU*28.)-.5,n=hash(vec2(k,2.));
  float s=fract(t*.34+n),d=R+.08+s*.75;
  if(abs(r-d)<.05&&abs(f)*r*TAU/28.<.016)col=mix(GOLD,LILAC,step(.5,n))*(1.-s)*ss(0.,.6,t);
 }
 return col;}

// ---------- 9. 2026 → 2027 ----------
vec3 burst(vec2 p,vec2 c,float a,float R,vec3 tint,float seed){
 if(a<0.||a>2.4)return vec3(0);
 vec2 d=p-c-vec2(0,95.*a*a);float r=length(d),k=R*(1.-exp(-3.2*a)),fade=ss(2.4,.6,a);vec3 col=vec3(0);
 if(r>k+20.)return col;
 for(int j=0;j<3;j++){float N=j==0?30.:j==1?22.:14.,w=atan(d.y,d.x)/TAU*N+float(j)*.37+seed,i=floor(w),n=hash(vec2(i,seed+float(j))),edge=k*(1.-float(j)*.27)*(.86+.14*n);
  float off=abs(fract(w)-.5)*r*TAU/N,len=edge*mix(.5,.16,ss(0.,1.6,a));
  if(r<edge&&r>edge-len&&off<5.5)col=max(col,mix(tint,vec3(1.,.96,.88),ss(edge-22.,edge,r))*mix(.3,1.,(r-edge+len)/len)*fade*(.55+.45*step(.25+.3*a,hash(vec2(i,floor(uT*14.))))));}
 return col+vec3(1.,.95,.85)*ss(k*.5+40.,0.,r)*ss(.16,0.,a);}
vec3 sFinal(vec2 p,float t){
 vec3 col=vec3(0);float a=t-uTurn;
 col+=burst(p,vec2(230.,560.),a,330.,GOLD,1.);col+=burst(p,vec2(860.,470.),a-.35,300.,LILAC,2.);
 col+=burst(p,vec2(180.,1560.),a-.75,300.,LILAC,3.);col+=burst(p,vec2(890.,1600.),a-1.05,330.,GOLD,4.);
 col+=burst(p,vec2(540.,330.),a-1.55,300.,ROSE,5.);col+=burst(p,vec2(190.,430.),a-2.1,290.,LILAC,6.);
 col+=burst(p,vec2(900.,760.),a-2.55,260.,GOLD,7.);col+=burst(p,vec2(300.,1650.),a-2.9,310.,GOLD,8.);col+=burst(p,vec2(800.,360.),a-3.3,310.,LILAC,9.);col+=burst(p,vec2(220.,500.),a-4.1,320.,GOLD,10.);col+=burst(p,vec2(870.,1610.),a-4.5,300.,ROSE,11.);
 float wide=ss(400.,300.,abs(p.x-540.));
 col*=1.-.9*wide*max(ss(530.,565.,p.y)*ss(720.,685.,p.y),max(ss(1165.,1195.,p.y)*ss(1290.,1260.,p.y),ss(1410.,1440.,p.y)*ss(1630.,1600.,p.y)));
 vec2 q=p-vec2(540.,960.);float yaw=.28*sin(t*1.25+.6),kick=1.+.06*exp(-5.*max(a,0.))*step(0.,a);
 // Ostatnia cyfra przewija się jak licznik
 float roll=a<-.08?0.:1.-exp(-9.*(a+.08))*cos(7.*(a+.08));
 vec3 d=vec3(0);
 if(q.x<222.*kick){d=digits(q,0.,yaw,kick);}
 else if(abs(q.y)<172.){
  vec3 up=digits(q+vec2(0,345.*roll),0.,yaw,kick),dn=digits(q-vec2(0,345.*(1.-roll)),1.,yaw,kick);d=up.x+up.z>0.?up:dn;}
 if(d.x+d.z>0.)col=d;else if(rbox(q,vec2(480.,190.),40.)<0.)col*=.25;
 return col;}

vec3 scene(int i,vec2 p,float t){
 if(i==0)return sGift(p,t);if(i==1)return sCar(p,t);if(i==2)return sRoad(p,t);if(i==3)return sCrowd(p,t);if(i==4)return sYear(p,t);
 if(i==5)return sWeek(p,t);if(i==6)return sPhone(p,t);if(i==7)return sSlots(p,t);if(i==8)return sSmile(p,t);return sFinal(p,t);}
void main(){
 vec2 f=gl_FragCoord.xy;f.y=uSize.y-f.y;vec2 p=f/uSize*vec2(1080.,1920.),cell=floor(f/uSize*uCells);
 float scramble=0.;int id=uA;float t=uTa;
 if(uMix>0.){
  // Przemiana rozchodzi się od środka, znak po znaku
  vec2 c=(cell+.5)/uCells*vec2(1080.,1920.);float front=length((c-C)/vec2(700.,620.))*.55+hash(cell+5.)*.45,k=uMix*1.25-front;
  if(k>0.){id=uB;t=uTb;}scramble=ss(.2,0.,abs(k));}
 vec3 col=scene(id,p,t);
 // Góra kadru należy do tekstu
 if(id!=9)col*=id==0?ss(695.,735.,p.y):ss(655.,700.,p.y);
 if(id==1||id==4||id==6||id==8)col*=ss(1430.,1385.,p.y);
 o=vec4(max(col,0.)/max(1.,max(col.r,max(col.g,col.b))),scramble);}`;

const GLYPH_FRAG=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uScene,uShapes;uniform vec2 uCells;uniform int uCount;uniform float uT,uDots,uDotTop;out vec4 o;
const int RAMP=9;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);float v[6];vec3 sum=vec3(0);float top=0.,total=0.,scramble=0.;
 for(int y=0;y<3;y++)for(int x=0;x<2;x++){
  vec4 s=texelFetch(uScene,c*ivec2(2,3)+ivec2(x,2-y),0);float b=max(s.r,max(s.g,s.b));v[y*2+x]=b;top=max(top,b);total+=b;sum+=s.rgb*b;scramble=max(scramble,s.a);}
 vec2 cell=vec2(float(c.x),uCells.y-1.-float(c.y));
 if(top<.05){
  // Puste komórki: spokojna fala kropek, jak na ekranie logowania egzaminu
  float w=sin(cell.x*.09+uT*.7)+cos(cell.y*.13-uT*.55),n=hash(cell);
  float room=smoothstep(uDotTop,uDotTop+14.,cell.y)*smoothstep(uCells.y-6.,uCells.y-26.,cell.y);
  if(scramble>.55&&n<scramble*.5){o=vec4(mix(vec3(1.,.68,.36),vec3(.6,.42,1.),n*2.)*.7,(floor(hash(cell+floor(uT*18.))*float(uCount-1))+1.)/255.);return;}
  o=w>-.3&&n<.55?vec4(vec3(.62,.5,.95)*.34*uDots*room,1./255.):vec4(0);return;}
 // Kontrast wewnątrz znaku wyostrza krawędzie
 for(int i=0;i<6;i++)v[i]=pow(v[i]/top,1.6)*pow(top,.8);
 int best=0;float err=1e9,low=1.;
 for(int i=0;i<6;i++)low=min(low,v[i]);
 if(low>pow(top,.8)*.5)best=1+int(clamp(total/6.*float(RAMP),0.,float(RAMP-1)));
 else for(int g=0;g<uCount;g++){vec4 a=texelFetch(uShapes,ivec2(g,0),0),b=texelFetch(uShapes,ivec2(g,1),0);
  float e=0.,d;d=a.x-v[0];e+=d*d;d=a.y-v[1];e+=d*d;d=a.z-v[2];e+=d*d;d=a.w-v[3];e+=d*d;d=b.x-v[4];e+=d*d;d=b.y-v[5];e+=d*d;
  if(e<err){err=e;best=g;}}
 if(best==0)best=1;
 if(scramble>.3&&hash(cell+floor(uT*18.))<scramble)best=1+int(hash(cell*1.7+floor(uT*18.))*float(uCount-1));
 vec3 col=sum/total;col/=max(max(col.r,max(col.g,col.b)),.001);
 o=vec4(col*mix(.34,1.,sqrt(top)),float(best)/255.);}`;

const DRAW_FRAG=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uGlyphs,uAtlas;uniform vec2 uRes,uCells;uniform float uAtlasN,uFade;uniform vec3 uGlowA;out vec4 o;
void main(){
 vec2 f=gl_FragCoord.xy/uRes*uCells;ivec2 c=ivec2(f);vec4 g=texelFetch(uGlyphs,c,0);vec2 q=fract(f);
 float n=floor(g.a*255.+.5),a=n>0.?texture(uAtlas,vec2((n+clamp(q.x,.02,.98))/uAtlasN,1.-q.y)).r:0.;
 vec3 col=g.rgb*a;
 // Poświata: rozmyte kolory sąsiednich znaków
 vec3 glow=vec3(0);float w=0.;
 for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){vec2 d=vec2(float(x)*1.5,float(y));float k=exp(-dot(d,d)*.16);vec3 s=texture(uGlyphs,(f+d*vec2(1.2,1.))/uCells).rgb;glow+=s*s*k;w+=k;}
 col+=glow/w*.2;
 vec2 p=vec2(gl_FragCoord.x/uRes.x*1080.,1920.-gl_FragCoord.y/uRes.y*1920.);
 vec2 h=(p-vec2(150.,1150.))/620.,l=(p-vec2(930.,980.))/680.;
 col+=vec3(1.,.5,.25)*exp(-dot(h,h)*2.2)*uGlowA.x+vec3(.42,.27,1.)*exp(-dot(l,l)*2.2)*uGlowA.y;
 col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
 o=vec4((col+vec3(3.,4.,6.)/255.)*uFade,1);}`;
