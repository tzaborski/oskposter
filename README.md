# Poster — generator postów Instagram

Posty 1080×1350 w HTML, eksport do PNG @2x (2160×2700). Style 1:1 z Figmy (Inter Display / Inter).

```bash
npm install
npm run dev            # http://localhost:4321 — galeria, auto-build, live reload, eksport
npm run new -- nazwa   # nowy post w posts/nazwa/
npm run build          # generuje posts/*/index.html z post.json
npm run export         # wszystkie posty → export/<slug>@2x.png (lub: npm run export -- kursy)
npm run video -- slug  # animowany post → export/<slug>.mp4 — rolka 9:16 (1080×1920, H.264, 30 fps, jedna pętla)
                       #   --post → export/<slug>-4x5.mp4 (1080×1350, gdy wideo nie idzie jako rolka)
                       #   dźwięk: pole "audio" w scene/scene.json (np. "audio/lektor.mp3")
                       #   opcje: --fps=60 --scale=2 (2160×2700) --loops=2 --seconds=10
npm run drive          # drive/index.html — lista plików z drive/ do pobrania (grafiki @2x i MP4 kopiuje z export/ sam)
```

## drive/ — pliki do pobrania

`npm run drive` kopiuje nowe i zmienione `export/*@2x.png` i `export/*.mp4` do `drive/`, a potem generuje `drive/index.html` z listą plików z `drive/` (najnowsze projekty na górze, według `created` z `post.json`). Linki mają atrybut
`download`, więc przeglądarka pobiera plik zamiast go odtwarzać. Na telefonie jest też przycisk „Zapisz w galerii”
(arkusz udostępniania → „Zapisz wideo” na iPhonie) — działa tylko przez HTTPS. Żeby wymusić pobieranie także przy otwarciu
linku do pliku bezpośrednio, dodaj w konfiguracji nginx (ścieżkę dopasuj do serwera):

```nginx
location /drive/ {
    autoindex off;
    location ~* \.(mp4|mov|webm|png|jpe?g)$ {
        add_header Content-Disposition "attachment";
    }
}
```

## Podgląd

`preview.html?slug=<slug>` (klik w post w galerii): po lewej post dopasowany do okna,
po prawej makieta telefonu z feedem i z profilem (siatka 3:4, aktualny post na pierwszym miejscu).
„Kadr profilu 3:4” pokazuje, co siatka profilu obetnie po bokach (po 34 px).
Zakładka „Rolka 9:16” pokazuje post w trybie `?reel` (1080×1920, tak jak w MP4) z interfejsem Rolek;
przy włączonym kadrze widać pas 4:5, który zostaje po przycięciu w feedzie.
Strzałki ← → przełączają posty. Dane konta do makiety są w `profile.json`,
a opis posta w polu `caption` w `post.json` (domyślnie nagłówek + podtytuł).

## Eksport MP4

Wymaga `ffmpeg` (`brew install ffmpeg`, albo ścieżka w `FFMPEG_PATH`). Chrome renderuje post klatka po klatce —
animacje są zatrzymane i przewijane dokładnie co 1/fps, więc wideo nie gubi klatek, a pętla zamyka się bez szwu.
Instagram publikuje wideo jako rolkę 9:16 — materiał 4:5 dostaje wtedy czarne pasy. Dlatego MP4 renderuje się
domyślnie na płótnie 1080×1920 (`?reel`): tło posta jest przedłużone, a projekt 1080×1350 stoi dokładnie na środku
(285 px nad i pod). W feedzie Instagram przycina rolkę do środkowego kadru 4:5 — widać wtedy dokładnie projekt.
W galerii i podglądzie przy animowanych postach są przyciski „Eksportuj MP4” / „Pobierz MP4” (z postępem renderu).

## Struktura

```
posts/<slug>/post.json    treść i układ posta (edytujesz to)
posts/<slug>/screen.png   screenshot do ramki (lub screen.html z mockupem)
posts/<slug>/index.html   WYGENEROWANY — nie edytuj
templates/post.html|css   wspólny szablon i style
assets/fonts, assets/icons
export/                   gotowe PNG
```

## post.json

Pozycje w px skopiowane z eksportu CSS w Figmie (`x` = left, `y` = top, `w` = width, `h` = height, `rotate` w stopniach).
Przy obróconych warstwach `x/y` to — jak w Figmie — lewy górny róg prostokąta otaczającego obrócony element; obrys (`border`) rysowany jest na zewnątrz.
Avatary: `seed` zmienia wygląd przy tej samej nazwie; paletę ustawisz w `avatarColors` posta.
W tekstach: `\n` = nowa linia, `**tekst**` = kolor akcentu (#6D47C7).

```json
{
  "title": "Nazwa w galerii",
  "still": 17.5,                       // opcjonalnie: moment animacji (s) zapisywany jako PNG
  "created": "2026-12-07T16:52:00Z",   // data dodania — galeria sortuje od najnowszych (ustawia npm run new)
  "headline": "Czarna linia\n**Fioletowa linia**",
  "subtitle": "Opis…",
  "typography": { "headlineSize": 47, "headlineLine": 57, "headlineWeight": 700,
                  "subtitleSize": 25, "subtitleLine": 34, "subtitleGap": 21, "subtitleWidth": 678 },
  "ellipses": [ { "x": -247, "y": 879, "size": 665, "opacity": 0.15 },
                { "x": 620, "y": 299, "size": 665, "opacity": 0.2 } ],
  "layers": [ … ],
  "footer": { "text": "…", "icon": "check-check", "y": 1180 }
}
```

Typy warstw (`layers`, rysowane w kolejności):

| type     | pola |
|----------|------|
| `device` | `src` (png/jpg lub .html), `x y w h`, `border` (15, rysowany na zewnątrz jak w Figmie), `radius` (24), `borderColor`, `shadow`, `rotate` |
| (3D)     | dla `device`/`image`: `tilt: { "x": 8, "y": -22, "perspective": 2200 }` (stopnie, efekt 3D), `depth` (grubość boku w px), `depthColors`, `gloss: true` (odblask), `shadowCss` — warstwy z `tilt` renderowane są z supersamplingiem 2× dla ostrości |
| (slider) | dla `device`/`image`: `src: ["a.png", "b.png", "c.png"]` → animowana karuzela ze swipe; `slides: { "hold": 2.2, "swipe": 0.75, "touch": true }` (czas postoju i przejścia w s, kółko „palca”). `slides.badges`: lista badge'y na każdy slajd — `{ "side": "left"|"right", "x", "y", "icon", "title", "text" }` (dla `left` x = prawa krawędź badge'a, dla `right` lewa); wyskakują po wjeździe ekranu i znikają przed swipe. Eksport PNG zatrzymuje animację na pierwszym ekranie |
| `image`  | jak `device`, bez ramki (np. `radius: 46`) |
| `icon`   | `name` (plik z assets/icons) lub `emoji`, `x y size`, `stroke` (px), `opacity`, `rotate`, `color` |
| `tile`   | kolorowy zaokrąglony kwadrat: `x y w h color radius rotate` |
| `card`   | biała karta: `avatar` (plik lub `{ "name", "seed" }` → Boring Avatars), `avatarSize`, `avatarY`, `label`, `labelY`, `x y w h rotate` |
| `avatar` | sam avatar Boring Avatars: `name`, `seed`, `variant` (beam), `colors`, `x y size rotate` |
| `html`   | `html` lub `file`, `x y w h` |
| `chip`   | statyczny badge: emblemat `src` (np. `../../assets/emblems/kurs.png`), `title`, `text`, `tags` (np. kategorie; `{ "label", "dashed": true }` = obrys przerywany), `size` (56), `scale` (powiększenie, np. 1.65), `tilt` (3D jak w device), `depth` (grubość karty), `x y rotate` |

Każda warstwa przyjmuje też `z`, `opacity` i `style` (dowolny obiekt CSS).
