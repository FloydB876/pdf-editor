# PDF Editor with OCR — iOS, Android and web

One codebase, three apps:

| Folder | What it is |
|---|---|
| `src/index.html` | The whole editor (UI + logic). Edit this. |
| `vendor/` | Offline copies of pdf.js, pdf-lib, Tesseract OCR + English data, signature fonts, icons |
| `scripts/build-web.mjs` | Builds `www/` (bundled into the native apps) and `pwa/` (home-screen web app) |
| `android/` | Android Studio project (Capacitor) |
| `ios/` | Xcode project (Capacitor) |

## Build

Requires Node 24+.

```
npm ci
npm run sync          # builds www/ and copies it into android/ and ios/
npx cap open android  # Android Studio → Run, or Build → Generate Signed App Bundle
npx cap open ios      # Xcode (on a Mac) → Run, or Product → Archive → upload
```

Every push to the `native-app` branch also builds automatically on GitHub (Actions tab):
an installable Android test APK, an iOS compile check, and the web app.

## Before submitting to the stores

* Set the real app name and ID in `capacitor.config.json` (`appName`, `appId` — e.g. `com.companyname.pdfeditor`)
  and in `android/app/build.gradle` (`applicationId`) and Xcode (Bundle Identifier). The ID can't change after the first upload.
* Android: create an upload key and build a signed App Bundle (.aab).
* iOS: set your Apple Developer team in Xcode → Signing & Capabilities.

## Open-source components

pdf.js (Apache 2.0), pdf-lib (MIT), Tesseract.js / tesseract.js-core and English traineddata (Apache 2.0),
Capacitor (MIT), Great Vibes and Dancing Script fonts (SIL Open Font License 1.1).
