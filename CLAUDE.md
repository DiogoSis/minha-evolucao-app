# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Minha evolução** (package/slug `meu-peso`, Android id `com.diogo.meupeso`, which must never change or installed data is lost) is a personal, offline Android app in React Native 0.86 + Expo SDK 57 + strict TypeScript. It tracks **weight** (Yoda1/OKOK C0 BLE scale, advertisements only, no GATT) and **daily steps** (watch, read from Health Connect). All data stays on-device in SQLite. UI text, error messages and docs are in pt-BR.

## Commands

```bash
npm test                                   # node --test tests/*.test.ts (Node 24+, or 22.18+ for type stripping + node:sqlite)
node --test tests/body.test.ts             # one test file
node --test --test-name-pattern="IMC" tests/body.test.ts   # one test by name
npm run typecheck                          # tsc --noEmit
npm run doctor                             # npx expo-doctor
npx expo install --check                   # dependency versions vs SDK 57

npm run start:go                           # Expo Go → demo mode (no native modules needed)
npx expo prebuild --platform android --clean && npx expo run:android --device   # real BLE + Health Connect
npm start                                  # dev-client Metro after a native build exists
```

Re-run `prebuild --clean` and rebuild after changing native deps or `app.json` (permissions, plugins). `android/` is generated and gitignored. Install packages with `npx expo install`, not `npm install`. Builds go through EAS (`eas.json`).

## Architecture

**Demo vs. native runtime.** `src/runtime.ts` exports `isDemo` (true inside Expo Go). Native modules must never be evaluated in Expo Go, so the switch points use a conditional `require`:
- `src/useScale.ts` → `useDemoScale` or `useBleScale`
- `src/health/healthSource.ts` → `demoHealthSource` or `healthConnectSource`
- `src/storage.ts` opens `pesagens-demo.db` or `pesagens.db`

Screens must only use these switch points and the hooks in `src/health/`, never import BLE / Health Connect directly. `tests/expo-go.test.ts` asserts the BLE module is not loaded in Expo Go.

**Pure core vs. Expo shell (this is what makes Node testing work).** Files imported by tests use explicit `.ts` import extensions and no Expo/RN imports:
- `src/storageCore.ts`: all SQL, schema and migrations against a minimal `SqlDb` interface. `src/storage.ts` is the thin expo-sqlite wrapper that opens the DB, calls `migrate`, and emits change events. Tests use `tests/helpers/sqlite.ts` (`memoryDb()`, a `node:sqlite` adapter).
- `src/health/sync.ts`: incremental sync with an injected store (90-day initial backfill, 48h overlap before the cursor, idempotent via upsert).
- `src/health/body.ts` (derived metrics), `src/health/view.ts` and `src/health/evolution.ts` (trends, stats, card visibility), `src/format.ts` (pt-BR formatting), `src/protocol.ts` (scale packet parser `parseC0`, `canSave`, `SCALE_ADDRESS`).

**Data flow.** Writes in `storage.ts` call `emitDataChanged(topics)` (`src/health/events.ts`); hooks in `src/health/useHealth.ts` subscribe by topic (`weight | steps | goals | sync | settings`) and reload themselves. The hook API is documented in `docs/data-api.md`.

**Data model invariants.**
- Only `weight` and `steps` are stored. BMI, BMR, body fat and lean mass are **computed at read time** from weight + profile, using age at each weigh-in's date. Never persist them.
- Steps are one sample per local day (id `hc:steps:YYYY-MM-DD`) from Health Connect's daily **aggregate**, never summed raw records (avoids phone+watch double counting). Today is partial and excluded from averages, comparisons and goals. `saveSamples` is an upsert that returns the number of changed rows.
- Schema version lives in `PRAGMA user_version` (`SCHEMA_VERSION` in `storageCore.ts`, currently 2). Migrations run in one transaction and must be idempotent. v2 added `settings` (`connections`, `profile` JSON), inferred connections for upgraders, dropped the old heart rate/HRV/stress/sleep data and reset `sync_state`.
- `connections === null` means "never chosen" → show Onboarding. Disconnecting a device keeps its history (`cardVisibility`: `active | history | hidden`).
- The only Health Connect permission is `READ_STEPS`.

**Scale capture.** Don't change the save lock (`savingLock`), `canSave`, `mergeSample` or the 90s capture timeout without being asked. Once a stable reading arrives it stays savable for the whole session (later unstable packets are ignored by `mergeSample`, so the save button doesn't flicker); only unstable readings expire after 8s. The parser expects exactly 15 bytes of manufacturerData starting with `C0`. Reference packet `C0 35 1C D9 13 88 00 00 25 50 E4 52 70 E3 BA` → 73.85 kg, stable. `impedanceRaw` is stored but never shown as a body measurement.

**Navigation.** `App.tsx`: a native stack (`Onboarding`, `Tabs`, `GoalForm`, `Privacy`) wrapping bottom tabs (`Evolution`, `Today`, `Metrics`, `Settings`). Param types and `openSettings(nav, section)` are in `src/navigation.ts`. A `request: Date.now()` param forces a re-scroll when params look the same.

## UI rules (from `docs/ux-spec.md`, which is the source of truth for screens and tokens)

- Light theme only. Tokens live in `src/theme.ts`.
- pt-BR number formatting, real minus `−` (U+2212). Use the helpers in `src/format.ts`.
- No red/green for data: direction toward a goal is written as text with neutral tokens. `danger` is only for destructive actions.
- Derived metrics always show the estimate disclaimer. Missing profile data hides the metric and shows the `missingText` hint linking to Ajustes › Perfil. Under 18, BMI category and body fat show the adults-only notice.
- Charts are custom SVG (`react-native-svg`), not a charting library.

## Project agents

`.claude/agents/` defines `ux-ui` (specs), `frontend` (screens/components) and `mobile-engineer` (BLE, Health Connect, SQLite, migrations, native config). Parts of their prompts still describe the removed heart rate/HRV/sleep features; trust the code, README and `docs/` over them.
