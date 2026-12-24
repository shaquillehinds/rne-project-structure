# rne-project-structure

My architecture rules for React Native / Expo Router apps, written as markdown that AI coding agents (and people) can follow. Drop the files into a project, reference them from its `CLAUDE.md`, and every screen, store, transport and component gets built the same way.

The rules are generic. Example names such as `journal` and `entry` are placeholders for whatever your app is about.

## The rules

| File | What it covers |
|---|---|
| [`rne-project-structure.rules.md`](docs/rne-project-structure.rules.md) | Where everything lives: `app/` ↔ `screens/` mirroring, screen folders and controllers, Zustand stores, local persistence, HTTP transports, component grouping, naming and path aliases. **Start here.** |
| [`component-structure.rules.md`](docs/component-structure.rules.md) | How a stateful component is built: a view, a styles file, and a controller that starts as one file and splits into `state` → `callbacks` → `effects` once it grows. |
| [`render-isolate.rules.md`](docs/render-isolate.rules.md) | How to stop unnecessary re-renders by moving state into small child components: side-effect, controller and observable isolates. |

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
  Home.screen.tsx                   JSX plus one controller() call
  home.screen.controller.tsx        hooks, state, callbacks, store access
  home.screen.styles.ts             StyleSheet for this screen only
```

## Using the rules in a project

### 1. Copy the rule files

From the root of your app:

```sh
git clone --depth 1 https://github.com/shaquillehinds/rne-project-structure.git /tmp/rne-project-structure
mkdir -p docs
cp /tmp/rne-project-structure/docs/*.md docs/
```

### 2. Install the packages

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
    "lint": "expo lint"
  }
}
```

For in-app notifications and dropdowns, see [Optional packages](#optional-packages).

### 3. Add the path aliases

In `tsconfig.json`:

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

### 4. Reference the rules from `CLAUDE.md`

Claude Code loads any file imported with `@path`. Put this in the `CLAUDE.md` at the root of your app:

```md
@node_modules/@shaquillehinds/react-native-essentials/rules/AGENT_RULES.md
@node_modules/@shaquillehinds/react-native-bottom-sheet/rules/AGENT_RULES.md
@node_modules/@shaquillehinds/react-native-svg-icons/rules/AGENT_RULES.md
@docs/rne-project-structure.rules.md
@docs/render-isolate.rules.md
@docs/component-structure.rules.md

Project-specific:

- Add the rules that only apply to this app here.
```

Keep the shared rule files unmodified and put anything specific to one app under "Project-specific".

For agents that don't support `@` imports, point to the files from whatever they read (`AGENTS.md`, `.cursor/rules/`, …) or paste the contents in.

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
