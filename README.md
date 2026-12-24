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

### 2. Install the dependencies the rules assume

- `expo-router` for routing
- `zustand` for in-memory state
- `axios` for transports, with `openapi-typescript` (dev) to generate API types
- [`@shaquillehinds/react-native-essentials`](https://www.npmjs.com/package/@shaquillehinds/react-native-essentials) for layouts, typography, sizing, storage accessors and render isolate hooks

`react-native-essentials` has its own peer dependencies (including `react-native-mmkv` and `react-native-reanimated`), so check its npm page when installing.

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
@docs/rne-project-structure.rules.md
@docs/render-isolate.rules.md
@docs/component-structure.rules.md

Project-specific:

- Every commit passes `npm run typecheck` (tsc --noEmit) and `npm run lint` (expo lint).
- Add the rules that only apply to this app here.
```

Keep the shared rule files unmodified and put anything specific to one app under "Project-specific".

For agents that don't support `@` imports, point to the files from whatever they read (`AGENTS.md`, `.cursor/rules/`, …) or paste the contents in.

## Companion packages

These packages ship their own agent rules at `rules/AGENT_RULES.md`. If your app uses one, import its rules in `CLAUDE.md` too:

```md
@node_modules/@shaquillehinds/<package>/rules/AGENT_RULES.md
```

| Package | Use it for |
|---|---|
| [`react-native-essentials`](https://www.npmjs.com/package/@shaquillehinds/react-native-essentials) | Layouts, typography, sizing, storage, render isolates (required by these rules) |
| [`react-native-bottom-sheet`](https://www.npmjs.com/package/@shaquillehinds/react-native-bottom-sheet) | Bottom sheets and modals |
| [`react-native-svg-icons`](https://www.npmjs.com/package/@shaquillehinds/react-native-svg-icons) | SVG icons |
| [`react-native-in-app-notification`](https://www.npmjs.com/package/@shaquillehinds/react-native-in-app-notification) | In-app notifications |
| [`react-native-dropdown-selector`](https://www.npmjs.com/package/@shaquillehinds/react-native-dropdown-selector) | Dropdown selectors |
