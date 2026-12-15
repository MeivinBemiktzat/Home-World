# עולם הבית

An Android game that combines Match-3 levels with renovating and designing a 3D house.

## Structure
- `web/`: the game itself (TypeScript + Three.js + Vite).
  - `src/match3/`: Match-3 engine (board, special pieces, boosters, animations).
  - `src/home/`: 3D engine (house, procedural PBR materials and textures, furniture models).
  - `src/data/levels.ts`: levels. Hand-made levels go in the `H` array, and a generator creates up to level 300.
  - `src/data/catalog.ts`: furniture and decor catalog. A new item takes a single `add(...)` line.
  - `src/data/house.ts`: rooms, furniture slots, finishes, and the renovation task sequence.
  - `src/core/`: game state and saving, economy, sounds.
  - `src/ui/`: screens (home, map, game, panels).
- `android/`: a native WebView wrapper with a bridge for reliable saving to a file (plus a backup), vibration and the back button.

## Build
```bash
cd web && npm install && npm run build
cd ../android && gradle assembleRelease
```
The signed APK is created at `android/app/build/outputs/apk/release/app-release.apk` (minSdk 24, targetSdk 34).
