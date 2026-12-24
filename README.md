# rne-project-structure

My architecture rules for React Native / Expo Router apps, written as markdown that AI coding agents (and people) can follow. Drop the files into a project, reference them from its `CLAUDE.md`, and every screen, store, transport and component gets built the same way.

The rules are generic. Example names such as `journal` and `entry` are placeholders for whatever your app is about.

## The rules

| File | What it covers |
|---|---|
| [`rne-project-structure.rules.md`](docs/rne-project-structure.rules.md) | Where everything lives: `app/` ↔ `screens/` mirroring, screen folders and controllers, Zustand stores, local persistence, HTTP transports, component grouping, naming and path aliases. **Start here.** |
| [`component-structure.rules.md`](docs/component-structure.rules.md) | How a stateful component is built: a view, a styles file, and a controller that starts as one file and splits into `state` → `callbacks` → `effects` once it grows. |
| [`render-isolate.rules.md`](docs/render-isolate.rules.md) | How to stop unnecessary re-renders by moving state into small child components: side-effect, controller and observable isolates. |

[`templates/transports/base/`](templates/transports/base) holds the source files that the transport rules build on.

## The structure at a glance

```
app/              expo-router routes (thin wrappers only)
screens/          screen implementations, mirrors app/ one-to-one
components/       reusable UI, grouped by kind (buttons/, modals/, flatlists/, …)
store/
  state/          zustand stores, one folder per domain
  local/          persistence accessors (MMKV)
transports/       class-based HTTP clients (axios)
hooks/            generic reusable hooks
utils/            pure helpers, constants, themes
styles/           shared StyleSheet fragments
@types/           global ambient types
configuration.ts  env/config
```

Data flows one way:

```
transports / store/local  →  store/state  →  controller  →  screen / component JSX
```

A typical screen:

```
app/platform/index.tsx              renders <HomeScreen /> and nothing else

screens/platform/index/
  index.ts                          re-exports the screen
  Home.screen.tsx                   JSX plus one useHomeController() call
  home.screen.controller.tsx        hooks, state, callbacks, store access
  home.screen.styles.ts             StyleSheet for this screen only
```

## Using the rules in a project

### 1. Replace the template's starter code (new apps only)

These rules keep routes in `app/` at the project root. The default `create-expo-app` template keeps them in `src/app/`, along with demo components and hooks. In a **new** app, delete that code and create the root folder:

```sh
rm -rf src scripts
npm pkg delete scripts.reset-project
mkdir app
```

`scripts/` only holds the template's `reset-project` script. The template's `README.md` still describes the code you just deleted, so rewrite it for your app. The app needs an `app/_layout.tsx` and an `app/index.tsx` before it runs again.

### 2. Copy the rules and transport files

From the root of your app:

```sh
git clone --depth 1 https://github.com/shaquillehinds/rne-project-structure.git /tmp/rne-project-structure
mkdir -p docs transports
cp /tmp/rne-project-structure/docs/*.md docs/
cp -Rn /tmp/rne-project-structure/templates/transports/base transports/
```

[`templates/transports/base/`](templates/transports/base) holds the `HttpClient` class, the default interceptors and the request types that every transport builds on. `-n` keeps `cp` from overwriting files your app already has.

### 3. Install the packages

These commands assume an Expo app that already uses `expo-router` (the default `create-expo-app` template does).

```sh
npx expo install @shaquillehinds/react-native-essentials @shaquillehinds/react-native-bottom-sheet \
  @shaquillehinds/react-native-svg-icons zustand axios expo-crypto \
  react-native-mmkv react-native-nitro-modules react-native-reanimated react-native-worklets \
  react-native-gesture-handler react-native-safe-area-context react-native-svg
```

`expo install` picks the versions that match your Expo SDK.

| Package | Why it's needed |
|---|---|
| [`@shaquillehinds/react-native-essentials`](https://www.npmjs.com/package/@shaquillehinds/react-native-essentials) | Layouts, typography, sizing, storage accessors and render isolate hooks |
| [`@shaquillehinds/react-native-bottom-sheet`](https://www.npmjs.com/package/@shaquillehinds/react-native-bottom-sheet) | Every modal |
| [`@shaquillehinds/react-native-svg-icons`](https://www.npmjs.com/package/@shaquillehinds/react-native-svg-icons) | Every icon |
| `zustand` | In-memory stores in `store/state/` |
| `axios` | HTTP clients in `transports/` |
| `expo-crypto` | Entity ids in store actions (`Crypto.randomUUID()`) |
| `react-native-mmkv`, `react-native-nitro-modules` | Storage behind `store/local/` |
| `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`, `react-native-safe-area-context`, `react-native-svg` | Required by `react-native-essentials` |

`react-native-mmkv` includes native code that isn't in Expo Go, so run the app as a development build (`npx expo run:ios` or `npx expo run:android`).

To generate API types from an OpenAPI spec, run `openapi-typescript` through `npx`:

```sh
npx openapi-typescript@7 transports/base/schemas/<api>.json -o transports/base/schemas/<api>.types.ts
```

It isn't in the install command because version 7 requires TypeScript 5, so installing it fails in new Expo apps that use TypeScript 6.

The rules require every commit to pass a type check and lint, so make sure `package.json` has both scripts:

```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "lint": "expo lint ."
  }
}
```

Keep the `.` in `expo lint .`. Without it, `expo lint` only checks `src/`, `app/` and `components/`, so errors in `screens/`, `store/` and `transports/` pass unnoticed.

The first `npm run lint` installs ESLint and creates `eslint.config.js`. Then make it ignore generated folders:

```js
{
  ignores: ['dist/*', 'ios/*', 'android/*', '.expo/*'],
},
```

For in-app notifications and dropdowns, see [Optional packages](#optional-packages).

### 4. Add the path aliases

In `tsconfig.json`, replace the template's `@/*` and `@/assets/*` aliases with these:

```json
{
  "compilerOptions": {
    "strict": true,
    "paths": {
      "@screens/*": ["./screens/*"],
      "@components/*": ["./components/*"],
      "@store/*": ["./store/*"],
      "@transports/*": ["./transports/*"],
      "@hooks/*": ["./hooks/*"],
      "@utils/*": ["./utils/*"],
      "@styles/*": ["./styles/*"],
      "@assets/*": ["./assets/*"],
      "@configuration": ["./configuration.ts"]
    }
  }
}
```

### 5. Reference the rules from `CLAUDE.md`

Claude Code loads any file imported with `@path`. Put this in the `CLAUDE.md` at the root of your app:

```md
@node_modules/@shaquillehinds/react-native-essentials/rules/AGENT_RULES.md
@node_modules/@shaquillehinds/react-native-bottom-sheet/rules/AGENT_RULES.md
@node_modules/@shaquillehinds/react-native-svg-icons/rules/AGENT_RULES.md
@docs/rne-project-structure.rules.md
@docs/render-isolate.rules.md
@docs/component-structure.rules.md

These rules win over `AGENTS.md` wherever the two disagree:

- Routes live in `app/` at the project root, not in `src/app/`.
- Lint with `npm run lint`, which covers the whole project.

Project-specific:

- Add the rules that only apply to this app here.
```

The precedence lines are there because the Expo template ships an `AGENTS.md` that tells agents routes live in `src/app/`.

Keep the shared rule files unmodified and put anything specific to one app under "Project-specific".

For agents that don't support `@` imports, point to the files from whatever they read (`AGENTS.md`, `.cursor/rules/`, …) or paste the contents in.

## Apps that use the old controller names

Earlier versions of these rules named controllers `homeController` or `EntryScreenController`. They are now `useHomeController` and `useEntryController`, and the split parts are `useEntryState`, `useEntryCallbacks` and `useEntryEffects`.

The old names break when React Compiler is on, which is the default in new Expo apps. The compiler only treats `use*` functions as hooks, so it caches the result of `homeController()` after the first render. State updates then never reach the screen, and no error is logged.

Until every controller in an app is renamed, keep the compiler off in `app.json`:

```json
{
  "expo": {
    "experiments": {
      "reactCompiler": false
    }
  }
}
```

## Optional packages

```sh
npx expo install @shaquillehinds/react-native-in-app-notification @shaquillehinds/react-native-dropdown-selector
```

| Package | Use it for |
|---|---|
| [`@shaquillehinds/react-native-in-app-notification`](https://www.npmjs.com/package/@shaquillehinds/react-native-in-app-notification) | In-app notifications |
| [`@shaquillehinds/react-native-dropdown-selector`](https://www.npmjs.com/package/@shaquillehinds/react-native-dropdown-selector) | Dropdown selectors |

Both ship their own agent rules. If your app uses one, import its rules in `CLAUDE.md` too:

```md
@node_modules/@shaquillehinds/<package>/rules/AGENT_RULES.md
```
