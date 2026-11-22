# Noor Line — Low-Vision Quran Reader (RP Edition)

A high-contrast, large-font, **one-line-at-a-time**, offline-first PWA Quran reader designed for people with **Retinitis Pigmentosa (RP)** and low vision.

## Live URLs (Firebase Hosting)
- **Stable (Production):** https://noor-line-quran.web.app
- **Dev (Testing):** https://noor-line-quran-dev.web.app

## Key Features
- **One Line at a Time (Dynamic Single-Line Engine):** Measures Arabic text against your active font size, font family, bold weight, word spacing, and reading column width so every line fits inside your central field of vision without wrapping.
- **Portrait ↔ Landscape Reflow:** Saves separate reading widths for portrait and landscape and reflows immediately on rotation while preserving your exact Ayah and word.
- **Full Reader Mode (`⛶`):** Hides top, progress, and bottom bars completely. Tap anywhere (1 finger) = Next line; 2- or 3-finger tap = Previous line; long-press (~0.5s) or tap top handle to exit.
- **High-Contrast Color Pairs + Continuous Custom Color Picker:** 17 curated pairs (including Yellow on Black, Solarized Dark/Light, Deep Navy, Warm Cream) plus independent continuous 2D spectrum pickers for Text & Background color with live WCAG contrast ratio.
- **Full Offline PWA & 114-Surah Download:** Service Worker precaching + IndexedDB storage for all 114 Surahs (Uthmani & IndoPak) and cached Arabic Google Fonts.
- **Bookmarkable Surah URLs & Numbered Home Screen Icons:** Every Surah (`/surah/1` – `/surah/114`) has its own manifest, numbered Home Screen icon, and per-Surah saved reading progress.

## Resuming on Another Computer
```bash
git clone <YOUR_GITHUB_REPO_URL>
cd quran-rp
npm install
npm run dev
```

### Deploying to Firebase Hosting from Another Computer
Both `dev` and `prod` Hosting targets are already configured in `.firebaserc` and `firebase.json`:
```bash
npx -y firebase-tools@latest login
npm run deploy:dev    # Deploy to https://noor-line-quran-dev.web.app
npm run deploy:prod   # Promote to https://noor-line-quran.web.app
```

## Credits & Attribution
- **Quranic Text & Translations:** Sourced via the public [Quran.com API v4](https://quran.com/developers) (Uthmani & IndoPak scripts; English translation: *The Clear Quran* by Dr. Mustafa Khattab).
- **Arabic Fonts:** [Scheherazade New](https://fonts.google.com/specimen/Scheherazade+New), [Amiri Quran](https://fonts.google.com/specimen/Amiri+Quran), and [Noto Naskh Arabic](https://fonts.google.com/specimen/Noto+Naskh+Arabic) via Google Fonts (SIL Open Font License 1.1).

## License
Source code is licensed under the [MIT License](LICENSE). Third-party Quranic data, translations, and fonts remain subject to their respective upstream licenses and attribution terms.
