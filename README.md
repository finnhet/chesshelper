# ChessHelper

Offline Android chess trainer: adaptive Elo placement game, bots from 400–3000 Elo, ~50k Lichess puzzles, and tips.
Everything runs on-device (Stockfish WASM); the app has no INTERNET permission.

## Build
Needs Node 22+, JDK 21 (or 17) and the Android SDK (`ANDROID_HOME`).
```
npm ci
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug   # APK: android/app/build/outputs/apk/debug/app-debug.apk
```
Or push to GitHub: the **Android debug APK** workflow builds it and attaches it as an artifact.

`npm run dev` runs it in a browser; `npm test` checks the Elo math.

Puzzles come from the Lichess puzzle database (CC0). Regenerate with `node scripts/build-puzzles.mjs <csv>`.
