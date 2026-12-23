// Oś czasu rolki (s), wspólna dla obrazu (index.html) i dźwięku (../gen-dzwiek.js).
// Wszystko leży na uderzeniach utworu audio/muzyka.mp3 (115 BPM, takt = 4 uderzenia). Utwór gęstnieje w 16. i 32. uderzeniu:
// tam zaczyna się dopasowanie do szkoły i wchodzą telefony. Wybuch (BOOM) trafia w uderzenie.
const BEAT=60/115,b=n=>n*BEAT,DURATION=134*BEAT;
// Zimny ogień → pisze „2027” → jedno światło → dopasowuje się do szkoły → telefony → zmiany w programie → nauka → rozmowa → branża → wzrost → mapa wdrożeń → rakiety → 2027
const ASK=0,WISH=b(5),OURS=b(12),FITS=b(16),APPS=b(32),CARE=b(42),LEARN=b(52),HELP=b(66),KNOW=b(82),GROW=b(94),MAP=b(104),LIFT=b(111),BOOM=b(114),FADE=.7;
const BIG=b(21),YOURS=b(25),TURN=b(27),MORPH=b(30.5);   // duża szkoła, Twoja szkoła, „Nie odwrotnie.”, przemiana w telefon
const TALK=[HELP+.8,HELP+2.3,HELP+3.9];           // dymki rozmowy
const FIRE={gold:'255,176,98',lilac:'168,128,255',rose:'255,150,170'};
// Fajerwerki: t = moment wybuchu, k = rodzaj (willow opada długo)
const BURSTS=[
 {t:BOOM,x:540,y:800,r:640,n:230,c:FIRE.gold,w:1.35,k:'willow'},
 {t:BOOM+.95,x:180,y:470,r:250,n:96,c:FIRE.lilac,w:1},{t:BOOM+1.35,x:910,y:380,r:270,n:104,c:FIRE.gold,w:1.05,k:'willow'},
 {t:BOOM+2.0,x:560,y:270,r:215,n:84,c:FIRE.rose,w:.95},{t:BOOM+2.5,x:905,y:1530,r:215,n:84,c:FIRE.lilac,w:.95},{t:BOOM+2.8,x:150,y:1480,r:235,n:92,c:FIRE.gold,w:1,k:'willow'},
 {t:BOOM+3.3,x:215,y:300,r:285,n:112,c:FIRE.gold,w:1.1,k:'willow'},{t:BOOM+3.75,x:890,y:460,r:245,n:96,c:FIRE.lilac,w:1},{t:BOOM+4.3,x:560,y:1660,r:245,n:92,c:FIRE.rose,w:.95},
 {t:BOOM+4.6,x:330,y:420,r:200,n:78,c:FIRE.lilac,w:.9},{t:BOOM+4.95,x:800,y:290,r:300,n:116,c:FIRE.gold,w:1.1,k:'willow'},{t:BOOM+5.45,x:160,y:560,r:225,n:86,c:FIRE.rose,w:.95},
 {t:BOOM+5.9,x:880,y:400,r:260,n:100,c:FIRE.lilac,w:1},{t:BOOM+6.2,x:420,y:270,r:240,n:92,c:FIRE.gold,w:1,k:'willow'},
 {t:BOOM+6.65,x:905,y:1540,r:225,n:88,c:FIRE.rose,w:.95},{t:BOOM+7.05,x:190,y:430,r:270,n:106,c:FIRE.lilac,w:1},{t:BOOM+7.45,x:840,y:310,r:300,n:116,c:FIRE.gold,w:1.1,k:'willow'},
 {t:BOOM+7.9,x:170,y:1530,r:240,n:94,c:FIRE.gold,w:1,k:'willow'},{t:BOOM+8.25,x:520,y:260,r:235,n:92,c:FIRE.rose,w:.95},{t:BOOM+8.75,x:890,y:440,r:260,n:100,c:FIRE.lilac,w:1},{t:BOOM+9.2,x:210,y:330,r:280,n:108,c:FIRE.gold,w:1.05,k:'willow'},
];
