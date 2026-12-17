// Lektor i oś czasu rolki (sekundy). Tu zmieniasz tekst i momenty startu, potem: node posts/trudne-pytania-rondo/nagraj.js
// text = napis na ekranie, say = tekst dla ElevenLabs (tylko gdy czyta się inaczej niż pisze).
// Długości i czasy słów pochodzą z nagrania (audio/timings.js).
window.LEKTOR = {
  duration: 44,
  segments: {
    pytanie: { start: 0.5, text: "Czy podczas wjazdu na to skrzyżowanie masz obowiązek ustąpić pierwszeństwa pojazdowi nadjeżdżającemu z lewej strony?" },
    // Bez lektora: tykanie stopera. Wchodzi 0,1 s wcześniej i wybrzmiewa pod początek odpowiedzi.
    odliczanie: { start: 7.5, length: 3, text: "3, 2, 1 (stoper)", sound: "stoper.mp3", soundAt: 7.4 },
    odpowiedz: { start: 10.75, text: "Poprawna odpowiedź to: nie." },
    c12: { start: 14.3, text: "Przed rondem stoi tylko znak C-12, ruch okrężny.", say: "Przed rondem stoi tylko znak ce dwanaście, ruch okrężny." },
    a7: { start: 18.45, text: "Brakuje znaku A-7, ustąp pierwszeństwa.", say: "Brakuje znaku a siedem, ustąp pierwszeństwa." },
    zasada: { start: 22.05, text: "Dlatego działa zasada prawej ręki. Auto z lewej ustępuje Tobie, a Ty ustępujesz temu z prawej." },
    zapamietaj: { start: 28.8, text: "Zapamiętaj: pierwszeństwo autom na rondzie daje dopiero C-12 razem z A-7.", say: "Zapamiętaj: pierwszeństwo autom na rondzie daje dopiero ce dwanaście razem z a siedem." },
    cta: { start: 35.05, text: "Udało Ci się? Napisz w komentarzu. Więcej trudnych pytań znajdziesz w OSKApp. Pobierz na oskapp.pl.", say: "Udało Ci się? Napisz w komentarzu. Więcej trudnych pytań znajdziesz w O-ES-KA, App. Pobierz na O-ES-KA, App, kropka pe el." },
  },
};
