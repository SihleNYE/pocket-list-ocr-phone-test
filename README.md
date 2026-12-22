# Pocket List — temporary OCR phone test

This is an isolated static test build of Pocket List, hosted separately from all existing Nyendwana Techworks and Zarbac sites. It bundles the official Tesseract.js browser engine 7.0.0, Tesseract.js-core 7.0.0, and the English model from `@tesseract.js-data/eng` 1.0.0. Runtime assets are served from this site; the page CSP permits same-origin scripts, workers, data and WebAssembly execution only.

## Try the test

Open `index.html` over HTTPS on a phone. Choose `test-fixtures/printed-shopping-note.png` for a reproducible printed-text test, or use a picture from your device. Tap **Read photo on this device**. Review and correct each suggestion, then add selected products to the temporary list.

Tesseract can misread names and prices; handwriting, glare, low contrast, tiny print and tilted photos are especially difficult. Check every suggestion.

## Privacy and boundaries

- The selected photo is decoded locally and passed to a same-origin web worker. There is no upload endpoint and the app code does not send selected photos anywhere.
- OCR engine files and the English language model are served from this same site. The strict CSP blocks cross-origin scripts, workers, connections and assets.
- The OCR worker uses `cacheMethod: 'none'`; app data is not written to localStorage, sessionStorage or IndexedDB. Static OCR assets may be kept by the browser's ordinary HTTP cache.
- The photo, recognized text and shopping list stay in the current page's memory and clear when the page is refreshed or closed. PDF output uses the browser's print dialog.
- The repository and Pages site are public, but no user photos, lists, personal data or secrets are included. Do not use sensitive images in this preview.
- This is an early test, not a production service or an independently security-audited app. It has not been verified on a physical phone.

## Package provenance

Bundled from official npm registry packages with versions pinned above. License files and package notes are under `assets/` and `licenses/`. `SHA256SUMS.txt` lists hashes for every included file except itself.
