// Oś czasu rolki (s), na uderzeniach utworu „Hazy After Hours” (121 BPM, takt = 4 uderzenia). Sceny zaczynają się na początku taktu,
// bit wchodzi z otwarciem prezentu (takt 8), a zawieszenia bitu wypadają przed slajdem week i przed 2027 (takt 44, patrz ../gen-dzwiek.js).
const BEAT=60/121.01,b=n=>n*BEAT;
// [scena, liczba uderzeń]
const PLAN=[['gift',12],['car',12],['road',12],['crowd',12],['year',20],['week',20],['phone',24],['slots',20],['smile',12],['final',20]];
const SCENES=[];{let at=0;for(const [name,beats] of PLAN){SCENES.push({name,at:b(at),len:b(beats),i:SCENES.length});at+=beats;}}
const DURATION=b(PLAN.reduce((s,p)=>s+p[1],0));
const S=Object.fromEntries(SCENES.map(s=>[s.name,s]));
const SWAP=1;                    // przemiana jednego obrazu w drugi
const OPEN=b(4);                 // wieczko prezentu
const EMPTY=b(12);                  // „A 1 stycznia?” liczone od początku sceny week
const LAND=b(8);                   // przelot przez rok zatrzymuje się na rekordzie (od początku sceny year)
const TURN=b(4);                   // 2026 → 2027 (od początku finału)
