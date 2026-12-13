# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Minha evolução** (package/slug `meu-peso`, Android id `com.diogo.meupeso`, which must never change or installed data is lost) is a personal, offline Android app in React Native 0.86 + Expo SDK 57 + strict TypeScript. It tracks **weight** (Yoda1/OKOK C0 BLE scale, advertisements only, no GATT) and **daily steps** (watch, read from Health Connect). All data stays on-device in SQLite. UI text, error messages and docs are in pt-BR.

## Commands

```bash
npm test                                   # node --test tests/*.test.ts (Node 24+, or 22.18+ for type stripping + node:sqlite)
node --test tests/body.test.ts             # one test file
node --test --test-name-pattern="IMC" tests/body.test.ts   # one test by name
npm run typecheck                          # tsc --noEmit
npm run lint                               # eslint (layer boundaries + React Compiler rules)
npm run format:check                       # prettier (npm run format to fix)
npm run doctor                             # npx expo-doctor
npx expo install --check                   # dependency versions vs SDK 57

npm run start:go                           # Expo Go → demo mode (no native modules needed)
npx expo prebuild --platform android --clean && npx expo run:android --device   # real BLE + Health Connect
npm start                                  # dev-client Metro after a native build exists
```

Re-run `prebuild --clean` and rebuild after changing native deps or `app.json` (permissions, plugins). `android/` is generated and gitignored. Install packages with `npx expo install`, not `npm install`. Builds go through EAS (`eas.json`).

## Architecture

Layers, with dependencies in one direction only (enforced by `no-restricted-imports` in `eslint.config.js`):

```
screens/ → ui/ + hooks/ → sync/ + data/ + platform/ → domain/
```

- `src/domain/`: pure business logic, no imports from other layers. `types.ts`, `dates.ts`, `math.ts`, `numberFormat.ts`, `series.ts`, `comparison.ts`, `goals.ts`, `insights.ts`, `devices.ts`, `chartScale.ts`, `export.ts`, `body/` (profile, formulas, BMI, derived metrics) and `scale/protocol.ts` (packet parser `parseC0`, `canSave`, `SCALE_ADDRESS`).
- `src/data/`: SQLite. `sql.ts` (`SqlDb` interface), `migrations.ts`, `repositories/{samples,goals,settings,syncState}.ts` hold all SQL. `store.ts` is the thin expo-sqlite wrapper (opens the DB, calls `migrate`, delegates, emits change events), and `events.ts` is the topic emitter.
- `src/platform/`: device integrations. `scale/` (BLE, demo), `health/` (Health Connect, demo source), `share/` (export via the share sheet).
- `src/sync/`: `syncHealth.ts` (pure incremental sync with an injected store: 90-day initial backfill, 48h overlap before the cursor, idempotent via upsert) and `syncController.ts` (global sync state, connect/disconnect, auto sync).
- `src/hooks/`: what screens read. `useLiveQuery`, `useData` (samples, goals, profile, connections, counts, summary, insights, `useSampleActions`), `useSync`, `useDevices` (`useVisibility`, `useWatchState`), `useMetricData`, `useBusy`.
- `src/ui/`: `theme.ts` (tokens), `format.ts` (pt-BR formatting and labels), `syncText.ts`, `confirm.ts` (`confirmDestructive`), `components/`.
- `src/app/`: `runtime.ts` (`isDemo`), `navigation.ts`, `navigationTheme.ts`, `TabsNavigator.tsx`, `PeriodContext.tsx`.
- `src/screens/<Screen>/`: one folder per screen. The screen file only orchestrates its subcomponents. Decisions and texts live in a pure `viewModel.ts`, tested in `tests/view-models.test.ts`.

Component rules: no nested ternaries in JSX (use a subcomponent or an early return), about 120 lines at most per component, and no `setState` in effects (the React Compiler lint rules are errors). To follow props, adjust state during render instead.

**Demo vs. native runtime.** `src/app/runtime.ts` exports `isDemo` (true inside Expo Go). Native modules must never be evaluated in Expo Go, so the switch points use a conditional `require`:
- `src/platform/scale/useScale.ts` → `useDemoScale` or `useBleScale`
- `src/platform/health/healthSource.ts` → `demoHealthSource` or `healthConnectSource`
- `src/data/store.ts` opens `pesagens-demo.db` or `pesagens.db`

Screens and `ui/` use only these switch points and the hooks in `src/hooks/`. They never import `data/`, BLE or Health Connect directly (lint error). `tests/expo-go.test.ts` and `tests/health-source-expo-go.test.ts` assert the native modules are not loaded in Expo Go.

**Pure core vs. Expo shell (this is what makes Node testing work).** Files imported by tests use explicit `.ts` import extensions and no Expo/RN imports (lint error). These are `src/domain/**`, `src/data/{sql,migrations}.ts`, `src/data/repositories/**`, `src/sync/syncHealth.ts`, the pure files in `src/platform/health/`, `src/ui/format.ts`, `src/ui/syncText.ts` and `src/screens/*/viewModel.ts`. SQL tests use `tests/helpers/sqlite.ts` (`memoryDb()`, a `node:sqlite` adapter).

**Data flow.** Writes in `data/store.ts` call `emitDataChanged(topics)` (`src/data/events.ts`). Hooks built on `useLiveQuery` subscribe by topic (`weight | steps | goals | sync | settings`) and reload themselves. Sync state lives in `sync/syncController.ts` and is read through `useSyncExternalStore` in `hooks/useSync.ts`. The hook API is documented in `docs/data-api.md`.

**Data model invariants.**
- Only `weight` and `steps` are stored. BMI, BMR, body fat and lean mass are **computed at read time** from weight + profile, using age at each weigh-in's date. Never persist them.
- Steps are one sample per local day (id `hc:steps:YYYY-MM-DD`) from Health Connect's daily **aggregate**, never summed raw records (avoids phone+watch double counting). Today is partial and excluded from averages, comparisons and goals. `saveSamples` is an upsert that returns the number of changed rows.
- Schema version lives in `PRAGMA user_version` (`SCHEMA_VERSION` in `src/data/migrations.ts`, currently 2). Migrations run in one transaction and must be idempotent. v2 added `settings` (`connections`, `profile` JSON), inferred connections for upgraders, dropped the old heart rate/HRV/stress/sleep data and reset `sync_state`.
- `connections === null` means "never chosen" → show Onboarding. Disconnecting a device keeps its history (`cardVisibility`: `active | history | hidden`).
- The only Health Connect permission is `READ_STEPS`.

**Scale capture.** Don't change the save lock (`savingLock`), `canSave`, `mergeSample` or the 90s capture timeout without being asked. Once a stable reading arrives it stays savable for the whole session (later unstable packets are ignored by `mergeSample`, so the save button doesn't flicker); only unstable readings expire after 8s. The parser expects exactly 15 bytes of manufacturerData starting with `C0`. Reference packet `C0 35 1C D9 13 88 00 00 25 50 E4 52 70 E3 BA` → 73.85 kg, stable. `impedanceRaw` is stored but never shown as a body measurement.

**Navigation.** `App.tsx` (providers only): a native stack (`Onboarding`, `Tabs`, `GoalForm`, `Privacy`) wrapping bottom tabs (`src/app/TabsNavigator.tsx`: `Evolution`, `Today`, `Metrics`, `Settings`). Param types and `openSettings(nav, section)` are in `src/app/navigation.ts`. A `request: Date.now()` param forces a re-scroll when params look the same.

## UI rules (from `docs/ux-spec.md`, which is the source of truth for screens and tokens)

- Light theme only. Tokens live in `src/ui/theme.ts`.
- pt-BR number formatting, real minus `−` (U+2212). Use the helpers in `src/ui/format.ts`.
- No red/green for data: direction toward a goal is written as text with neutral tokens. `danger` is only for destructive actions.
- Derived metrics always show the estimate disclaimer. Missing profile data hides the metric and shows the `missingText` hint linking to Ajustes › Perfil. Under 18, BMI category and body fat show the adults-only notice.
- Charts are custom SVG (`react-native-svg`), not a charting library.

## Project agents

`.claude/agents/` defines `ux-ui` (specs), `frontend` (screens/components) and `mobile-engineer` (BLE, Health Connect, SQLite, migrations, native config). Parts of their prompts still describe the removed heart rate/HRV/sleep features. Trust the code, README and `docs/` over them.
