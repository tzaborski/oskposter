# Import danych — animowany post do feedu

1080×1350 (4:5), 30 fps, 10 s, MP4 H.264, bez dźwięku. HTML/CSS + wektorowe awatary. Dane osób są przykładowe.

Margines redakcyjny: co najmniej 70 px dla tekstów i logo. Nie jest to oficjalna safe area Instagrama. Dla postów feed nie stosujemy safe area Reels. Format 4:5 mieści się w obsługiwanych proporcjach; obecnie wspierane jest także 3:4.
Źródło rozmiarów: https://buffer.com/resources/instagram-image-size/

Podgląd: /scenes/data-import/index.html
Zatrzymanie: ?t=0.9
Prowadnice: ?t=0.9&guides=1
Eksport: npm run render -- --scene data-import
Okładka: npm run render -- --scene data-import --still --time 0.9 --out outputs/data-import-cover.png

0–2 s: pojawienie profili; 2–7.5 s: przenoszenie i zapełnianie listy; 8–10 s: potwierdzenie importu. renderFrame(t) wylicza stan z czasu absolutnego, również przy cofaniu.

Proponowany opis:
Nowy system nie musi oznaczać zaczynania od zera. 💜
Przeniesiemy dane ze starego systemu i pomożemy Ci wprowadzić obecnych oraz nowych kursantów. Z OSKADMIN przejdziesz przez zmianę krok po kroku.
Sprawdź oskadmin.pl

#OSKADMIN #SzkołaJazdy #OSK #ImportDanych

Awatary: boring-avatars 2.0.4, wariant Beam, wygenerowane lokalnie do SVG. Licencja MIT w avatars/LICENSE. Generator roboczy: work/avatar-generator/generate.mjs. Źródło: https://github.com/boringdesigners/boring-avatars
Panel wzorowany na zrzucie użytkownika; kolumny: Imię i nazwisko, Kursy, Status. Bez ścieżek przerywanych i bez footera.
