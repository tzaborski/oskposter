#!/usr/bin/env node
// Składa ścieżkę rolki: utwór scene/audio/muzyka.mp3 + efekty z syntezy (zimny ogień, rakiety, wybuchy) → scene/audio/sciezka.mp3.
// Użycie: node posts/nowy-rok-rolka/gen-dzwiek.js        Czasy bierze ze scene/czas.js.
const fs=require('fs'),path=require('path'),{execFileSync,spawnSync}=require('child_process');
const T=new Function(fs.readFileSync(path.join(__dirname,'scene/czas.js'),'utf8')+';return {b,DURATION,WISH,FITS,BIG,YOURS,MORPH,APPS,CARE,LEARN,HELP,KNOW,GROW,MAP,LIFT,BOOM,TALK,BURSTS};')();
const {b,DURATION,WISH,FITS,BIG,YOURS,MORPH,APPS,CARE,LEARN,HELP,KNOW,GROW,MAP,LIFT,BOOM}=T;
const SR=48000,N=Math.ceil(DURATION*SR),TAU=Math.PI*2;
const bus=()=>[new Float32Array(N),new Float32Array(N)],dry=bus(),wet=bus();   // wet idzie do pogłosu
let seed=7;const R=()=>((seed=(seed*16807)%2147483647)/2147483647),noise=()=>R()*2-1;
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function put(at,len,pan,send,fn){                    // fn(czas od startu, numer próbki) → wartość
 const l=Math.cos((pan+1)*Math.PI/4),r=Math.sin((pan+1)*Math.PI/4),s=Math.round(at*SR),n=Math.round(len*SR);
 for(let i=0;i<n;i++){const j=s+i;if(j<0||j>=N)continue;const v=fn(i/SR,i);dry[0][j]+=v*l;dry[1][j]+=v*r;wet[0][j]+=v*l*send;wet[1][j]+=v*r*send;}
}
// ---------- Efekty: narzędzia ----------
function air(at,len,vol,from,to,shape,pan=0,send=.5){ // szum przez pływający filtr pasmowy
 let lo=0,band=0;put(at,len,pan,send,t=>{const u=t/len,f=2*Math.sin(Math.PI*Math.min(.24,from*(to/from)**u/SR));lo+=f*band;const hi=noise()-lo-.55*band;band+=f*hi;return band*shape(u)*vol;});
}
function boom(at,size,pan){                          // wybuch: niskie uderzenie, przytłumiony huk, potem trzaski
 put(at,1.8,pan*.4,.55,t=>Math.sin(TAU*(34*t+(1-Math.exp(-t*13))*3.6))*Math.exp(-t*3.3)*(1-Math.exp(-t*700))*.38*size);
 air(at,.42,.75*size,2600,420,u=>(1-Math.exp(-u*90))*Math.exp(-u*7),pan,.9);
 let l=0,l2=0;put(at,1.6,pan,.8,t=>{const c=.02+.16*Math.exp(-t*9);l+=(noise()-l)*c;l2+=(l-l2)*c*1.4;return l2*Math.exp(-t*3.6)*2.1*size;});
 for(let i=0,n=Math.round(70*size);i<n;i++){const d=.35+R()**.8*1.7;let h=0;const v=(.30+R()*.50)*Math.exp(-(d-.35)*1.2)*size;put(at+d,.02,Math.max(-1,Math.min(1,pan+noise()*.6)),.7,t=>{const q=noise(),o=q-h;h=q;return o*Math.exp(-t*330)*v;});}
}
// ---------- Efekty ----------
{let h=0,g=0;put(0,WISH+2.7,0,.18,t=>{if(R()>.9992)g=.6+R();g*=.997;const n=noise(),v=n-h;h=n;return v*(.048+.24*g)*smooth(t/.12)*(1-smooth((t-WISH-1.9)/.7));});}   // zimny ogień
[.0,.5,1.02,1.52].forEach((d,i)=>air(WISH+.12+d,.5,.10,900,2600,u=>Math.sin(Math.PI*u)**2,(i-1.5)*.4));                       // cztery pociągnięcia pisma
air(FITS,1.0,.13,500,2400,u=>Math.sin(Math.PI*u)**2,.3);
air(LIFT-.1,BOOM-LIFT-.06,.34,260,5200,u=>u**2.2*(1-smooth((u-.95)/.05)),0,.4);                                                 // rakiety: narastanie i cisza tuż przed wybuchem
for(let i=0;i<9;i++)put(LIFT+.05+i*.06,.85,(i/4-1)*.8,.5,t=>Math.sin(TAU*(700*t+(620+i*45)*t*t))*Math.sin(Math.PI*clamp(t/.85))**2*.05);
[BIG,YOURS,MORPH].forEach(t=>air(t-.05,.6,.21,350,1500,u=>Math.sin(Math.PI*u)**2));                                             // zmiany kształtu szkoły
[APPS,CARE,LEARN,HELP,KNOW,GROW,MAP].forEach(t=>air(t-.4,.85,.22,450,2400,u=>u**2*(1-u)*6.7));                                   // przejścia między scenami
const pop=(at,vol,pan)=>put(at,.16,pan,.35,t=>(Math.sin(TAU*(420*t+(1-Math.exp(-t*60))*5))*Math.exp(-t*34)+.5*noise()*Math.exp(-t*160))*(1-Math.exp(-t*900))*vol);
T.TALK.forEach((t,i)=>pop(t,.46,i?-.3:.35));[2.0,2.6].forEach((d,i)=>pop(LEARN+d,.50,i?.35:-.35));                                 // dymki i naklejki
const spark=(at,vol,pan)=>{let h=0;put(at,.03,pan,.8,t=>{const n=noise(),v=n-h;h=n;return v*Math.exp(-t*210)*vol;});};
for(let i=0;i<70;i++)spark(CARE+.55+i/70*1.9,.12+R()*.12,noise()*.7);                                                          // licznik zmian
for(let i=0;i<108;i++)spark(MAP+.35+i/108*1.75,.18+R()*.18,noise()*.8);                                                       // punkty na mapie
air(GROW+.4,2.1,.20,380,2100,u=>u*(1-smooth((u-.85)/.15)),.2);                                                                // kula jedzie w górę
for(const o of T.BURSTS)boom(o.t,o.t===BOOM?1:.2+o.r/1400,(o.x-540)/540*.8);

// ---------- Pogłos (Freeverb) ----------
const COMB=[1116,1188,1277,1356,1422,1491,1557,1617],PASS=[556,441,341,225],K=SR/44100;
const reverb=(x,spread)=>{const out=new Float32Array(N);for(const c of COMB){const d=new Float32Array(Math.round((c+spread)*K));let i=0,lp=0;for(let n=0;n<N;n++){const y=d[i];lp=y*.72+lp*.28;d[i]=x[n]+lp*.86;out[n]+=y;if(++i===d.length)i=0;}}
 for(const c of PASS){const d=new Float32Array(Math.round((c+spread)*K));let i=0;for(let n=0;n<N;n++){const y=d[i],v=out[n];d[i]=v+y*.5;out[n]=y-v;if(++i===d.length)i=0;}}return out;};
const rev=[reverb(wet[0],0),reverb(wet[1],23)];
const pcm=Buffer.alloc(N*8);
for(let c=0;c<2;c++){let hp=0,last=0;for(let n=0;n<N;n++){const v=dry[c][n]+rev[c][n]*.055;hp=.9975*(hp+v-last);last=v;const t=n/SR,end=1-smooth((t-DURATION+1.1)/1.05);pcm.writeFloatLE(Math.tanh(hp*1.15)*end,(n*2+c)*4);}}
// ---------- Miks ----------
// Utwór leci ciągiem, bez cięć i ściszania; wygasza się dopiero z obrazem. Efekty mają być wyraźnie słyszalne, więc na ich czas utwór lekko ustępuje (sidechain, bez przerw).
const START=.50,LUFS=-14,EFFECTS=1.5;
const dir=path.join(__dirname,'scene/audio'),music=path.join(dir,'muzyka.mp3'),out=path.join(dir,'sciezka.mp3'),raw=path.join(require('os').tmpdir(),`efekty-${process.pid}.f32`);
fs.writeFileSync(raw,pcm);
const input=['-f','f32le','-ar',SR,'-ac',2,'-i',raw,'-i',music],f=x=>x.toFixed(4);
const mix=`[1:a]aresample=${SR},atrim=${START}:${f(START+DURATION)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${f(DURATION-2)}:d=1.95[m];`
 +`[0:a]volume=${EFFECTS},asplit[fx][key];[m][key]sidechaincompress=threshold=0.09:ratio=2.2:attack=8:release=260[duck];[duck][fx]amix=inputs=2:normalize=0:duration=longest,atrim=0:${f(DURATION)}`;
const loud=+spawnSync('ffmpeg',['-hide_banner',...input,'-filter_complex',mix+',ebur128[o]','-map','[o]','-f','null','-'],{encoding:'utf8'}).stderr.match(/Integrated loudness:\s+I:\s+(-?[\d.]+)/)[1];
execFileSync('ffmpeg',['-y','-loglevel','error',...input,'-filter_complex',`${mix},volume=${f(LUFS-loud)}dB,alimiter=limit=.80:attack=4:release=90:level=0[o]`,'-map','[o]','-map_metadata','-1','-b:a','256k',out]);
if(process.env.EFEKTY)execFileSync('ffmpeg',['-y','-loglevel','error',...input.slice(0,8),'-af',`volume=${EFFECTS},volume=${f(LUFS-loud)}dB`,process.env.EFEKTY]);   // same efekty, do kontroli poziomu
fs.unlinkSync(raw);console.log(`✓ ${path.relative(process.cwd(),out)} (${DURATION.toFixed(2)} s, przed wyrównaniem ${loud} LUFS)`);
