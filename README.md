# FilmCarousel

[Open FilmCarousel](https://peterkuo.github.io/film-carousel/) · [More web apps](https://peterkuo.github.io/webApps/)

**FilmCarousel** is a 100% client-side darkroom studio (`v001 · Beta`) for iPhone, iPad, Android phones and tablets, and desktop browsers. Turn any photo into a gallery-ready **EXIF archival film frame** or slice wide-angle shots into **seamless 2- or 3-slide Instagram 4:5 carousels** (`1080×1350` PNG per slide) — with zero uploads, zero compression, and zero watermarks.

## Key features

- **Ready in 0 seconds**: Preloads 3 procedural wide-angle film sample scenes with realistic metadata so you can test every frame and swipe transition immediately.
- **Auto JPEG EXIF reading**: Upload, drag & drop, or paste (`Ctrl+V` / `⌘V`) a local JPEG to auto-populate camera model, focal length, aperture, shutter speed, and ISO right in your browser (GPS data is never placed on frames).
- **4 archival film frame styles**: Leica Archival (warm `#F8F7F4` paper white + red dot), Polaroid Wide, Darkroom Gallery, and Frosted Glass (blurred color-matched backdrop with cross-browser fallback).
- **Seamless IG 4:5 carousel slicer**: Choose 2 slides (`8:5`) or 3 slides (`12:5`), pick Full Bleed / Paper Mat / Dark Mat backdrops, drag horizontally directly on the canvas to frame cuts away from faces, and preview the swipe inside a built-in IG phone simulator.
- **Lossless client-side export**: Download single framed PNGs, tap any individual slide card (`1080×1350` PNG — ideal on iOS Safari), export all slides sequentially, or use system share where supported. Toggle the subtle `FILMCAROUSEL ARCHIVE` signature on or off anytime.
- **Beta language support**: Full studio UI in **English** and **Traditional Chinese (Taiwan)** (`zh-TW`). Unsupported languages fall back to English. Help, update, and offline labels cover 18 languages.

## Privacy and page views

Your photos are decoded, framed, sliced, and re-encoded **entirely inside your browser**. Nothing is uploaded to any server, GPS coordinates are never printed onto frames, and Canvas re-encoding strips original image metadata on export. Only interface preferences (language and style toggles) stay in `localStorage`.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/film-carousel/`. Requests use a fixed title and a random cache buster and **exclude URL parameters, hash fragments, filenames, EXIF fields, and image data**. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed Home Screen app keeps a separate copy — use **? → Check for updates and install** to upgrade it. Both modes work offline using their last complete copy.

To keep a fixed snapshot, press **Ctrl+S**, **⌘S**, or use **? → Download offline HTML**. The saved HTML file never updates itself even when online; download it again for newer releases.

- **iPhone / iPad**: Open in Safari → Share → **Add to Home Screen**.
- **Android**: Open in Chrome → `⋮` menu → **Install** or **Add to Home screen**.

## Version history

Open **Help (?)** and expand **Version history** while online to open or download archived older releases (`history/index.json`). `v001 · Beta` is the initial release, so the history list starts empty (`[]`).

## Limitations

- Uploaded images are scaled down so the longest side is at most `2200px` (capped below 4.8 MP) to prevent mobile browser memory crashes.
- Automatic EXIF reading supports standard JPEG (`APP1 Exif`) files; PNG, WebP, or HEIC images remain fully supported with manual EXIF editing.
- On iPhone Safari, sequential batch downloads may be throttled by the browser — tap individual slide cards below the canvas to save each `1080×1350` PNG reliably.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

`tools/prepare-preview.mjs` prepares the preview release number and rebuilds `offline.html`. `tools/preview.mjs` serves the app locally at `http://127.0.0.1:4173/`. After release authorization, publish from clean `main` with `node tools/publish.mjs` (validates `tools/directory-names.json`, archives previous release when present, pushes `main`, and syncs the public directory).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Rights](docs/RIGHTS.md) · [Handoff](docs/HANDOFF.md)
