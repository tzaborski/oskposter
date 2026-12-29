#!/usr/bin/env node
// Składa ścieżkę rolki z nagrań z Mixkit (audio/, licencje w audio/LICENCJE.md) → scene/audio/sciezka.mp3. Nic nie jest syntezowane.
// Użycie: node posts/unwrapped-2026/gen-dzwiek.js        Czasy bierze ze scene/czas.js.
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawnSync}=require('child_process');
const {S,OPEN,EMPTY,LAND,TURN,DURATION,BEAT}=new Function(fs.readFileSync(path.join(__dirname,'scene/czas.js'),'utf8')+';return {S,OPEN,EMPTY,LAND,TURN,DURATION,BEAT};')();
const SR=48000,N=Math.ceil(DURATION*SR),SRC=path.join(__dirname,'audio'),out=[new Float32Array(N),new Float32Array(N)];
const files=Object.fromEntries(fs.readdirSync(SRC).filter(f=>/^\d+\.(wav|mp3)$/.test(f)).map(f=>[path.parse(f).name,f]));

// ---------- Nagrania: poziom i moment uderzenia mierzone z pliku ----------
const cache={};
function clip(id){
 if(cache[id])return cache[id];
 const raw=spawnSync('ffmpeg',['-v','error','-i',path.join(SRC,files[id]),'-ac','2','-ar',SR,'-f','f32le','-'],{maxBuffer:1e9}).stdout,x=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),n=x.length>>1,W=960;
 const rms=[];for(let i=0;i+W<=n;i+=W/2){let s=0;for(let k=0;k<W;k++)s+=x[(i+k)*2]**2+x[(i+k)*2+1]**2;rms.push(Math.sqrt(s/W/2));}
 const max=Math.max(...rms),on=rms.findIndex(v=>v>max*.12);
 return cache[id]={x,n,max,onset:on*W/2/SR,peak:rms.indexOf(max)*W/2/SR};
}
const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
// put(nagranie, moment w rolce, poziom dB, opcje): `by` = co trafia w ten moment (onset | peak | start pliku)
function put(id,at,db,{by='onset',len=1e9,fadeIn=.004,fadeOut=.12,pan=0,from=0}={}){
 const c=clip(id),lead=by==='start'?from:c[by],s0=Math.round((at-(by==='start'?0:lead-from))*SR),skip=Math.round(from*SR),n=Math.min(c.n-skip,Math.round(len*SR)),g=10**(db/20)/c.max,l=Math.min(1,1-pan)*g,r=Math.min(1,1+pan)*g;
 for(let i=0;i<n;i++){const j=s0+i;if(j<0||j>=N)continue;const e=smooth(i/SR/fadeIn)*smooth((n-i)/SR/fadeOut);out[0][j]+=c.x[(i+skip)*2]*l*e;out[1][j]+=c.x[(i+skip)*2+1]*r*e;}
}
const bed=(id,from,to,db,fade=.8,skip=0)=>put(id,from,db,{by:'start',from:skip,len:to-from,fadeIn:fade,fadeOut:fade});

// ---------- Przejścia ----------
[S.car,S.road,S.crowd,S.year,S.week,S.phone,S.slots,S.smile,S.final].forEach((s,i)=>put(['1492','1490','2604','1471','2607'][i%5],s.at,-23,{by:'peak',pan:i%2?.25:-.25}));
// ---------- Prezent ----------
put('2385',.7,-23,{len:1.3,fadeOut:.3});put('2350',OPEN,-17);
// ---------- Elka ----------
put('1538',S.car.at+.45,-19,{by:'peak',pan:-.35,fadeOut:.8});put('717',S.car.at+1.75,-25,{pan:.2});
// ---------- Droga ----------
bed('1554',S.road.at-.3,S.road.at+S.road.len+.3,-27);put('1484',S.road.at+1.6,-24,{by:'peak',pan:.6,fadeOut:.5});put('1484',S.road.at+3.9,-25,{by:'peak',pan:-.6,fadeOut:.5});
// ---------- Kursanci: gwar, a gdy układają znak, owacja ----------
bed('364',S.crowd.at-.3,S.crowd.at+S.crowd.len+.3,-26,.9,4);put('437',S.crowd.at+2.4,-22,{len:3.8,fadeOut:1.2});
// ---------- Przelot przez rok i rekord ----------
put('1486',S.year.at+LAND-.5,-23,{by:'peak',fadeIn:.5,fadeOut:.6});put('788',S.year.at+LAND,-15,{by:'peak',len:6,fadeOut:2.5});
// ---------- Dziesięć elek, potem 1 stycznia ----------
bed('369',S.week.at-.2,S.week.at+EMPTY+.6,-27);put('867',S.week.at+1.7,-23);put('1490',S.week.at+EMPTY+.35,-20,{by:'peak',pan:.2});
bed('1175',S.week.at+EMPTY,S.week.at+S.week.len+.3,-23,.7);put('717',S.week.at+EMPTY+2.0,-26,{pan:-.4});put('718',S.week.at+EMPTY+2.5,-27,{pan:.4});
// ---------- Telefon: sześć dotknięć na uderzeniach (jak w obraz.js) ----------
for(let i=0;i<6;i++){const t=S.phone.at+(9+i)*BEAT;put('1120',t,-18,{pan:i%2?.25:-.25});put('2357',t+.05,-25,{pan:i%2?.25:-.25});}
put('951',S.phone.at+7.5,-21);
// ---------- Grafik: odwołane i przejęte ----------
put('2388',S.slots.at+1.4,-24,{len:2.6,fadeOut:.8});put('2569',S.slots.at+1.35,-26,{pan:-.3});put('2569',S.slots.at+2.1,-27,{pan:.3});
for(let i=0;i<8;i++)put('2357',S.slots.at+3.6+i*.225,-22,{pan:((i*5)%8)/8-.45});
put('600',S.slots.at+5.5,-21);
// ---------- Uśmiech ----------
put('2354',S.smile.at+.15,-19);put('2018',S.smile.at+1.25,-23);put('523',S.smile.at+1.6,-23,{fadeOut:.8});
// ---------- 2026 → 2027 i fajerwerki (momenty i strony jak w obraz.js) ----------
const Z=S.final.at+TURN;
put('3103',Z-.15,-24,{by:'peak',fadeIn:.2,len:3.2,fadeOut:.4});put('1143',Z,-13,{by:'peak',fadeIn:.2});
[[0,230],[.35,860],[.75,180],[1.05,890],[1.55,540],[2.1,190],[2.55,900],[2.9,300],[3.3,800],[4.1,220],[4.5,870]].forEach(([a,x],i)=>put(['1689','2994','2993','2989','3104','2990'][i%6],Z+a,i?-20-(i%3):-16,{by:'peak',pan:(x-540)/700,fadeOut:.6}));
put('462',Z+.4,-24,{len:DURATION-Z-.4,fadeIn:.8,fadeOut:2});

// ---------- Miks: utwór ciągiem, efekty na wierzchu ----------
// Rolka zaczyna się w 7. takcie utworu. Utwór jest głośno zmasterowany, więc najpierw schodzi do MUSIC (LUFS), żeby zostawić miejsce efektom
const MUSIC_FILE=path.join(SRC,'muzyka-hazy-after-hours-132.mp3'),START=.035+7*4*BEAT,MUSIC=-17.9,LUFS=-14,dir=path.join(__dirname,'scene/audio'),raw=path.join(os.tmpdir(),`efekty-${process.pid}.f32`),f=v=>v.toFixed(4);
const pcm=Buffer.alloc(N*8);for(let i=0;i<N;i++){const end=smooth((DURATION-i/SR)/.5);pcm.writeFloatLE(out[0][i]*end,i*8);pcm.writeFloatLE(out[1][i]*end,i*8+4);}
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(raw,pcm);
const input=['-f','f32le','-ar',SR,'-ac',2,'-i',raw,'-i',MUSIC_FILE];
const measure=(args)=>+spawnSync('ffmpeg',['-hide_banner',...args,'-f','null','-'],{encoding:'utf8'}).stderr.match(/Integrated loudness:\s+I:\s+(-?[\d.]+)/)[1];
const music=measure(['-ss',f(START),'-t',f(DURATION),'-i',MUSIC_FILE,'-af','ebur128']);
const mix=`[1:a]aresample=${SR},atrim=${f(START)}:${f(START+DURATION)},asetpts=PTS-STARTPTS,volume=${f(MUSIC-music)}dB,afade=t=in:d=0.03,afade=t=out:st=${f(DURATION-2.2)}:d=2.15[m];[0:a]asplit[fx][key];[m][key]sidechaincompress=threshold=0.07:ratio=2:attack=10:release=280[duck];[duck][fx]amix=inputs=2:normalize=0:duration=longest,atrim=0:${f(DURATION)}`;
const loud=measure([...input,'-filter_complex',mix+',ebur128[o]','-map','[o]']);
const track=path.join(dir,'sciezka.mp3');
execFileSync('ffmpeg',['-y','-loglevel','error',...input,'-filter_complex',`${mix},volume=${f(LUFS-loud)}dB,alimiter=limit=.84:attack=4:release=90:level=0[o]`,'-map','[o]','-map_metadata','-1','-b:a','256k',track]);
if(process.env.EFEKTY)execFileSync('ffmpeg',['-y','-loglevel','error',...input.slice(0,8),'-af',`volume=${f(LUFS-loud)}dB`,process.env.EFEKTY]);   // same efekty, do kontroli
fs.unlinkSync(raw);console.log(`✓ ${path.relative(process.cwd(),track)} (${DURATION.toFixed(2)} s, przed wyrównaniem ${loud} LUFS)`);
