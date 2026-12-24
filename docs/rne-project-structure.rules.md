# AI Agent Rules — React Native / Expo Router App Architecture

These rules describe how code is organized in this project. Follow them for every file you create or modify. They are generic: swap the example names for whatever domain the app is about.

If `@shaquillehinds/react-native-essentials` is installed, also read its bundled `rules/AGENT_RULES.md` (`node_modules/@shaquillehinds/react-native-essentials/rules/AGENT_RULES.md`) for UI-level rules (layouts, typography, sizing). This document covers project structure; that one covers the component toolkit.

---

## 0. Non-negotiables

1. **`app/` contains routes only. `screens/` contains screens.** A route file renders exactly one screen component and nothing else.
2. **`app/` and `screens/` mirror each other one-to-one.** Every route in `app/` has a matching folder at the same path in `screens/`.
3. **Every screen is a folder, never a bare file.** A screen folder contains at minimum `index.ts` and `<Name>.screen.tsx`.
4. **Logic lives in controllers, not in screen or component render bodies.** A `.screen.tsx` file is JSX plus a single `use<Name>Controller()` call.
5. **Zustand stores live in `store/state/<domain>/` and are split into `index.ts`, `<domain>.state.ts`, `<domain>.model.ts`, and `<domain>.default.ts` when the store has a "current" entity (§3.1).**
6. **Persistence lives in `store/local/` and uses `createStorageAccessors` / `createStorageAccessorsDynamic` from `@shaquillehinds/react-native-essentials`.** Never import `@react-native-async-storage/async-storage` or `react-native-mmkv` directly.
7. **HTTP lives in `transports/` as class-based clients extending `HttpClient`, one class per API resource, one file per HTTP method.** Transports are only called from store actions or multiStateFunctions.
8. **Components are grouped by kind (`buttons/`, `modals/`, `flatlists/`, …) with a `<Name>.<kind>.tsx` suffix.**
9. **Always use the path aliases** (`@screens/*`, `@components/*`, `@store/*`, `@transports/*`, `@hooks/*`, `@utils/*`, `@styles/*`, `@assets/*`, `@configuration`). Never use deep relative imports like `../../../../`. (Inside `transports/`, relative imports to `base/` are the existing convention and acceptable.)
10. **File naming is `camelCase.kind.ts` for non-component files and `PascalCase.kind.tsx` for React components.** Examples: `home.screen.controller.tsx`, `home.screen.styles.ts`, `Home.screen.tsx`, `Primary.button.tsx`, `journal.storage.ts`, `entry.model.ts`.
11. **Icons come from `@shaquillehinds/react-native-svg-icons`.** Use it whenever you add an SVG icon, and replace existing SVG icon imports that don't use it.
12. **Modals are built with `@shaquillehinds/react-native-bottom-sheet`.** Use it whenever you build a modal, and replace existing modals that aren't built with it.
13. **Every commit passes `npm run typecheck` (`tsc --noEmit`) and `npm run lint` (`expo lint .`).** Keep the `.`: without it, `expo lint` only checks `src/`, `app/` and `components/`, and skips `screens/`, `store/`, `transports/`, `hooks/` and `utils/`.

---

## 1. Top-level layout

```
app/            expo-router file-based routes (thin wrappers only)
screens/        screen implementations, mirrors app/
components/     reusable UI, grouped by kind
store/
  state/        zustand stores (in-memory app state)
  local/        persistence accessors (MMKV via createStorageAccessors)
transports/     HTTP clients (axios, class-based)
hooks/          generic reusable hooks
utils/          pure helpers, constants, themes, encryption, parsers
styles/         shared StyleSheet fragments
@types/         global ambient .d.ts type declarations
configuration.ts  env/config (API base URLs etc.)
```

Path aliases are defined in `tsconfig.json` (`@store/*` → `./store/*`, etc.). Add an alias if you add a new top-level folder.

---

## 2. `app/` ↔ `screens/` relationship (most important rule)

### 2.1 What goes in `app/`

`app/` is owned by expo-router. It holds:

- **Route files** — one per screen, containing only a default export that renders the matching screen component.
- **`_layout.tsx` files** — navigator declarations (`Stack`, `Tabs`) plus any layout-level chrome that wraps a whole route group (global modals for that group, lock overlays, loading overlays, auth gating). From Expo SDK 56, import `Tabs` from `expo-router/js-tabs`; importing it from `expo-router` is deprecated. `Stack` still comes from `expo-router`.
- **`+not-found.tsx`** — the catch-all. It renders a screen, so it follows the same rules as any other route file and has a matching `screens/+not-found/` folder.

A route file must look like this and nothing more:

```tsx
// app/platform/index.tsx
import HomeScreen from '@screens/platform/index';

export default function HomeRoute() {
  return <HomeScreen />;
}
```

```tsx
// app/platform/journal/[jid]/[eid].tsx
import EntryScreen from '@screens/platform/journal/[jid]/[eid]';

export default function EntryRoute() {
  return <EntryScreen />;
}
```

Rules:

- No hooks, no store access, no logic, no styles in a route file. If you feel the urge, it belongs in the screen's controller.
- Route component names end in `Route`; screen component names end in `Screen`.
- Route files do **not** read `useLocalSearchParams` and pass params down. The screen's controller reads params itself.
- `_layout.tsx` files may be richer: they declare the navigator, list `<Stack.Screen name="..." />` for each child route, and can mount group-wide overlays or modals. Logic in a layout should still be small; extract anything substantial into a hook under `hooks/` or a component under `components/layouts/`.

### 2.2 What goes in `screens/`

`screens/` mirrors `app/` **path for path**, but every route file becomes a **folder**:

```
app/index.tsx                              → screens/index/
app/auth/index.tsx                         → screens/auth/index/
app/auth/onboarding.tsx                    → screens/auth/onboarding/
app/platform/index.tsx                     → screens/platform/index/
app/platform/journal/[jid]/index.tsx       → screens/platform/journal/[jid]/index/
app/platform/journal/[jid]/[eid].tsx       → screens/platform/journal/[jid]/[eid]/
app/+not-found.tsx                         → screens/+not-found/
```

- Dynamic segments keep their bracket names (`[jid]`, `[eid]`) in `screens/` too.
- `_layout.tsx` files have **no** counterpart in `screens/`. Neither do the other special files that don't render a screen (`+html.tsx`, `+native-intent.tsx`, `+api.ts` routes).
- `app/` route groups `(group)` are mirrored as folders with the same name.

### 2.3 Anatomy of a screen folder

Minimum:

```
screens/<path>/<name>/
  index.ts                       re-export of the screen component (default export)
  <Name>.screen.tsx              JSX only; calls the controller once
```

Standard (most screens):

```
screens/platform/index/
  index.ts
  Home.screen.tsx
  home.screen.controller.tsx     all hooks, state, callbacks, store access
  home.screen.styles.ts          StyleSheet.create for this screen only
```

Large screens (controller split into a folder):

```
screens/platform/journal/[jid]/[eid]/
  index.tsx
  Entry.screen.tsx
  entry.screen.styles.ts
  entry.screen.controller/
    index.tsx                    composes state → callbacks → effects
    state.tsx                    useState / store selectors / refs / derived memos
    callbacks.tsx                event handlers, receives state
    effects.tsx                  useEffect blocks, receives state + callbacks
```

Multi-step / wizard screens may nest further inside the controller folder (e.g. `<name>.screen.controller/<name>.steps/<name>.step1.tsx`, `<name>.types.ts`). The pattern is: the controller folder owns everything non-visual for that screen.

### 2.4 `index.ts`

Always exactly:

```ts
import HomeScreen from './Home.screen';

export default HomeScreen;
```

The route file imports from the folder (`@screens/platform/index`), never from the `.screen.tsx` file directly.

### 2.5 `<Name>.screen.tsx`

- Default-exports a function component named `<Name>Screen`.
- First line of the body calls the controller: `const controller = useHomeController();` or `const { state, callbacks } = useEntryController();`.
- The rest is JSX. Every value or handler in the JSX comes from `controller`, `state`, or `callbacks`.
- **One exception, for refs:** if the controller returns a ref, destructure it on the second line (`const { inputRef } = state;`) and pass `ref={inputRef}`. Writing `ref={state.inputRef}` makes `react-hooks/refs` report every other `state.x` in the view.
- Root element is `ScreenLayout` from the essentials package.
- Imports its own `styles` from `./<name>.screen.styles`.
- No `useState`, `useEffect`, store hooks, or business logic here. Early-return branches based on controller state (locked → `<LockedLayout />`, loading → `null`) are fine.

### 2.6 Controllers

**Simple controller** (`<name>.screen.controller.tsx`):

```tsx
export default function useHomeController() {
  const [show, setShow] = useState(false);
  const journals = useJournal(state => state.journals);      // store selectors
  const getJournal = useJournal(state => state.get);
  const router = useRouter();

  useEffect(() => { /* … */ }, []);

  const onJournalPress = async (journal: Journal) => { /* … */ };
  const onPlusButtonPress = () => setShow(true);

  return { show, setShow, journals, router, onJournalPress, onPlusButtonPress };
}
```

- Named `use<Name>Controller`, because it is a hook. The `use` prefix is required, not a style choice. React Compiler only treats `use*` functions as hooks: it caches the result of a call like `homeController()` or `HomeController()` after the first render, so the screen stops updating and nothing is logged. ESLint's `react-hooks/rules-of-hooks` also rejects hooks inside a camelCase function that doesn't start with `use`.
- The file name has no `use`: `home.screen.controller.tsx` exports `useHomeController`.
- Returns a flat object. The screen destructures or dot-accesses it.
- Reads route params with `useLocalSearchParams<{ ... }>()` here, not in `app/`.
- Selects store slices individually (`useX(state => state.y)`), never `const store = useX()` unless the whole store is needed.

**Split controller** (`<name>.screen.controller/`):

```tsx
// index.tsx
export default function useEntryController() {
  const state = useEntryState();
  const callbacks = useEntryCallbacks(state);
  useEntryEffects(state, callbacks);
  return { state, callbacks };
}

// state.tsx
export default function useEntryState() { /* hooks, selectors, refs, memos */ return { ... }; }
export type EntryStateReturn = ReturnType<typeof useEntryState>;

// callbacks.tsx
export default function useEntryCallbacks(state: EntryStateReturn) { /* handlers */ return { ... }; }
export type EntryCallbacksReturn = ReturnType<typeof useEntryCallbacks>;

// effects.tsx
export default function useEntryEffects(state: EntryStateReturn, callbacks: EntryCallbacksReturn) { /* useEffect only */ }
```

- Use the split form when a controller passes roughly 80–100 lines or mixes many effects with many handlers. Below that, keep it in one file.
- Order is always state → callbacks → effects. Effects may use callbacks; callbacks may use state; state depends on nothing local.
- Export the `ReturnType` types so downstream files type against the real shape.
- `state` is a hook argument in `callbacks.tsx` and `effects.tsx`, and `react-hooks/immutability` rejects writing through it. End ref names in `Ref` and destructure before writing: `const { saveTimerRef } = state;`, then `saveTimerRef.current = …`. Set Reanimated shared values with `state.offset.set(y)`, not `state.offset.value = y`.

### 2.7 Styles

- `<name>.screen.styles.ts` default-exports a `StyleSheet.create({...})`.
- Only styles used by that screen. Shared styles go in `styles/`.
- Use `relativeX` / `relativeY` / `normalize` for sizes, never raw dp numbers.

### 2.8 Adding a new screen — checklist

1. Create `app/<path>/<name>.tsx` (or `index.tsx`) with the 4-line route wrapper.
2. Register it in the nearest `_layout.tsx` with `<Stack.Screen name="<name>" />`.
3. Create `screens/<path>/<name>/` with `index.ts`, `<Name>.screen.tsx`, `<name>.screen.controller.tsx`, `<name>.screen.styles.ts`.
4. Navigate to it with `router.push('/<path>/<name>')` from a controller.

---

## 3. `store/` folder

Two sub-folders with a strict dependency direction: `store/state` may import from `store/local`; `store/local` never imports from `store/state`.

### 3.1 `store/state/` — zustand stores

One folder per domain:

```
store/state/<domain>/
  index.ts             create<DomainState>(...) — the store + default export use<Domain>
  <domain>.state.ts    type DomainState = { …fields, …actions }
  <domain>.model.ts    type DomainModel = { … }  (the data entity)
  <domain>.default.ts  export const default<Domain>: DomainModel = { … } (only with a "current" entity)
  actions/             (optional) one file per complex action
    new.<domain>.ts
    mod.<domain>.ts
    del.<domain>.ts
    get<Things>.ts
```

Plus a cross-store folder:

```
store/state/(multiStateFunctions)/
  <verb><Thing>.multiStateFunction.ts
```

**`<domain>.model.ts`** — the entity shape only. May compose shared base types (e.g. `BaseFileModel = { id: string; owner: string; createdAt: string; updatedAt: string }`). Dates are ISO strings, never `Date` (§3.2). No functions.

**`<domain>.default.ts`** — a single exported constant holding the empty/initial entity. Used both as initial store value and as the reset value.

**`<domain>.state.ts`** — the full store type. Convention:

```ts
export type JournalState = {
  journal: JournalModel;                 // the "current" entity (optional, see below)
  showJournalOptionsModal: boolean;      // UI flags owned by this domain

  /** Top Level Operations **/
  new: (input: Pick<JournalModel, 'name' | 'password'>, ownerId: string) => Promise<JournalModel | null>;
  get: (id: string, ownerId: string) => Promise<JournalModel | null>;
  mod: (updates: Partial<JournalModel> & { id: string }, ownerId: string) => Promise<JournalModel | null>;
  del: (id: string, ownerId: string) => Promise<JournalModel | null>;
  import: (item: JournalModel) => Promise<void>;
  default: () => void;                   // reset current entity to default

  /** State attachments */
  journals: Record<string, JournalModel>;
  journalIds: string[];
  getJournals: (ownerId: string) => Promise<Record<string, JournalModel>>;

  setShowJournalOptionsModal: (bool: boolean) => void;
};
```

- CRUD actions are named `new`, `get`, `mod`, `del` (short, consistent). Add `import`, `default`, and collection getters (`getXs`, `getRecentXs`) as needed.
- Simple setters are `set<Field>`.
- Return the entity (or `null`) from mutations so controllers can chain.
- **The "current" entity is optional.** Keep it when several screens work on one open item without passing its id around; `mod` and `del` must then update both `journal` and `journals`. When screens get the id from the route, read the item from the collection instead (`useJournal(state => state.journals[id])`). Then leave out `journal`, `default()` and `<domain>.default.ts`, and have `get` put the item in `journals`.
- **Owner ids are for apps with accounts**, where several people's data can be on one device. An app without accounts leaves them out everywhere: the `ownerId` parameters, the model's `owner` field and the `` `${ownerId}-` `` key prefix (`journalStorage.store(journal.id, journal)`). A list that was keyed only by owner, such as `journalIdsStorage`, becomes a plain `createStorageAccessors`. Say so in the app's `CLAUDE.md`. Adding accounts later means moving data that is already saved, so decide before the first release.

**`index.ts`** — the store:

```ts
import * as Crypto from 'expo-crypto';

const useJournal = create<JournalState>(
  (set, get): JournalState => ({
    journal: defaultJournal,
    showJournalOptionsModal: false,

    /** Top Level Operations **/
    new: async (input, ownerId) => {
      const now = new Date().toISOString();                              // dates are ISO strings, see §3.2
      const journal: JournalModel = { id: Crypto.randomUUID(), ...input, owner: ownerId, createdAt: now, updatedAt: now };
      journalStorage.store(`${ownerId}-${journal.id}`, journal);        // persist first
      set(state => ({ ...state, journal, journals: { [journal.id]: journal, ...state.journals } }));
      return journal;
    },
    get: async (id, ownerId) => {
      const journal = journalStorage.retrieve(`${ownerId}-${id}`);
      if (journal) set(state => ({ ...state, journal }));
      return journal ?? null;
    },
    // …mod, del, import, default
    default: () => set(state => ({ ...state, journal: defaultJournal })),

    /** Other Operations **/
    journals: {},
    journalIds: [],
    setShowJournalOptionsModal: showJournalOptionsModal => set(state => ({ ...state, showJournalOptionsModal })),
  }),
);

export default useJournal;
```

- Default export is `use<Domain>`. No named exports from `index.ts`.
- Every `set` uses the updater form and spreads `...state`.
- Actions persist via `store/local` accessors, then update memory. Persistence and memory must not drift.
- When an action's body grows past ~20 lines, move the pure part into `actions/<verb>.<domain>.ts` as an async function that takes a props object and returns the data to `set`. The store action stays as the thin glue that calls it and applies `set`.

**`actions/` files**:

```ts
type NewEntryProps = { journal: Parameters<EntryState['new']>[0]; ownerId: string; recents: EntryModel[] };
export default async function newEntry(props: NewEntryProps) { /* build entity, persist, return { entry, recentEntries } */ }
```

Type inputs via `Parameters<DomainState['action']>[n]` so they stay in sync with the state type.

**`(multiStateFunctions)/`** — functions that orchestrate more than one store from outside React:

```ts
export default async function deleteJournalMultiStateFunction(props?: { journalId: string; ownerId: string }) {
  const delJournal = useJournal.getState().del;
  const delEntry = useEntry.getState().del;
  // …
}
```

- Use `useX.getState()`, never hooks — these are plain async functions callable from anywhere.
- Name `<verb><Thing>MultiStateFunction`, file `<verb><Thing>.multiStateFunction.ts`.

**Consuming stores** (controllers/components): always select individual slices —

```ts
const journals = useJournal(state => state.journals);
const getJournal = useJournal(state => state.get);
```

### 3.2 `store/local/` — persistence with `createStorageAccessors`

All persistence goes through `createStorageAccessors<T>(key)` and `createStorageAccessorsDynamic<T>(baseKey)` from `@shaquillehinds/react-native-essentials`. These wrap a shared MMKV instance; calls are **synchronous**.

```
store/local/
  index.ts                         app-wide accessors (app info, tokens, theme)
  storage.types.ts                 types for persisted shapes not owned by a state model
  <domain>/
    <domain>.storage.ts            accessors for that entity
    <sub>.storage.ts               additional accessors (recents, ids lists, secrets)
  delete<Thing>.storage.ts         cross-accessor cleanup functions
```

**Fixed key → `createStorageAccessors`**

```ts
// store/local/index.ts
import { createStorageAccessors } from '@shaquillehinds/react-native-essentials';
import { AppCache } from './storage.types';

export const appInfoStorage = createStorageAccessors<AppCache>('app-info');
export const jwtStorage = createStorageAccessors<string>('jwt');

// usage
appInfoStorage.store({ version: '1.0.0' });
const info = appInfoStorage.retrieve();   // AppCache | undefined
jwtStorage.remove();                       // returns removed value
```

**Keyed by an id → `createStorageAccessorsDynamic`**

```ts
// store/local/journal/journal.storage.ts
import { createStorageAccessorsDynamic } from '@shaquillehinds/react-native-essentials';
import { JournalModel } from '@store/state/journal/journal.model';

export const journalStorage = createStorageAccessorsDynamic<JournalModel>('journal');
export const journalIdsStorage = createStorageAccessorsDynamic<string[]>('journal-ids');

// usage — every method takes the key suffix first
journalStorage.store(`${ownerId}-${journalId}`, journal);
journalStorage.retrieve(`${ownerId}-${journalId}`);   // JournalModel | undefined
journalStorage.remove(`${ownerId}-${journalId}`);
journalStorage.retrieveAll();                          // JournalModel[]
journalIdsStorage.retrieve(ownerId) ?? [];
```

Rules:

- One accessor per persisted shape, exported as a named `const` ending in `Storage`. Do not write hand-rolled `store/retrieve/remove` function triplets — the accessor already provides them.
- Base keys are short kebab-case strings scoped by entity (`'journal'`, `'entry'`, `'recent-entries'`, `'identity-secret'`). Suffixes compose the owning id(s): `` `${ownerId}-${entityId}` ``, or just the entity id in an app without accounts (§3.1). Never prefix with `@` or an app name; the shared instance already isolates the namespace.
- Use `Dynamic` whenever there can be many instances of a shape. Use plain when there is exactly one.
- Do not `JSON.stringify` / `JSON.parse` — the accessor handles serialization. Objects serialize; strings/numbers/booleans store natively.
- **Dates are stored and typed as ISO strings.** Accessors serialize objects with JSON, so a `Date` comes back as a string while its type still says `Date`. Declare the field as `string`, set it with `new Date().toISOString()`, and build a `Date` only where you format or compare it.
- Do not wrap accessor calls in `try/catch` for parse errors; `retrieve` already returns `undefined` on failure. Handle `undefined` at the call site (`?? []`, `?? null`).
- Calls are synchronous. Do not `await` them. Store actions may still be `async` for other reasons, but don't add `async` solely for storage.
- In components, prefer `accessor.use()` (or `useObject` / `useString` / …) for reactive reads instead of manually retrieving inside an effect.
- Cross-accessor cleanup (delete an owner and everything under it) is a default-exported function in `store/local/delete<Thing>.storage.ts` that calls the individual accessors' `remove` methods. `removeAll()` on a `Dynamic` accessor clears every suffix — use it for "wipe this entity type" cases.
- `storage.types.ts` holds only shapes that have no `store/state` model (app cache, version info). Entity shapes are imported from their `<domain>.model.ts`.

---

## 4. `transports/` folder

Class-based, typed HTTP clients built on axios. Structure:

```
transports/
  index.ts                         re-exports ./transports
  transports.ts                    const transports = { main: new MainTransport(CONFIG.restUrl), … }
  base/
    HttpClient.ts                  axios wrapper class; protected `instance`
    interceptors.ts                defaultInterceptors (response passthrough, error logging)
    transports.types.ts            TransportAxiosRequest<Body, Param, Query>, Interceptors
    schemas/
      <api>.json                   OpenAPI spec (source of truth for types)
      <api>.types.ts               generated by openapi-typescript — never edit by hand
  REST/
    <api>/
      index.ts                     class <Api>Transport: instantiates one client per resource
      <resource>/
        index.ts                   class <Resource>Client extends HttpClient
        requests/
          index.ts                 groups requests + Props/Return namespaces
          get.ts / post.ts / put.ts / patch.ts / del.ts   one file per HTTP method
```

**`base/`** — `HttpClient.ts`, `interceptors.ts` and `transports.types.ts` are supplied. Copy them from [`templates/transports/base/`](https://github.com/shaquillehinds/rne-project-structure/tree/master/templates/transports/base) if the project doesn't have them, rather than writing your own.

**`transports.ts`** is the single entry point:

```ts
const transports = { main: new MainTransport(CONFIG.restUrl) };
export default transports;
// usage: await transports.main.identity.get({ query: { name } });
```

**`REST/<api>/index.ts`** — one transport class per API, one property per resource, each mounted at its sub-path:

```ts
export default class MainTransport {
  constructor(baseUrl: string, interceptors?: Interceptors) {
    this.root = new RootClient(baseUrl + '/', interceptors);
    this.identity = new IdentityClient(baseUrl + '/identity', interceptors);
  }
  root: RootClient;
  identity: IdentityClient;
}
```

A nested path like `/identity/validate` gets its own client folder (`identityValidate/`), not a method on `identity`.

**`REST/<api>/<resource>/index.ts`** — the client class. One method per HTTP verb, delegating to the request file with `.bind(this)`:

```ts
export default class IdentityClient extends HttpClient {
  constructor(baseUrl: string, interceptors?: Interceptors) {
    super(baseUrl, interceptors || defaultInterceptors);
  }
  async get(props: IdentityRequestsProps.GetIdentity): IdentityRequestsReturn.GetIdentity {
    return await identityRequests.get.bind(this)(props);
  }
  async post(props: IdentityRequestsProps.CreateIdentity): IdentityRequestsReturn.CreateIdentity {
    return await identityRequests.post.bind(this)(props);
  }
}
```

Method names are `get`, `post`, `put`, `patch`, `del` (not `delete` — reserved word).

**`requests/<method>.ts`** — the actual call plus its types:

```ts
export async function post(this: IdentityClient, requestProps: CreateIdentityProps) {
  const { query, body } = requestProps;                       // plus param when the URL needs it
  const { data } = await this.instance.post<Awaited<CreateIdentityReturn>>(`/`, body, { params: query });
  return data;
}

type CreateIdentityBody = { name: string; password: string }; // define body
type CreateIdentityParam = Record<never, never>;              // define param (none here)
type CreateIdentityQuery = Record<never, never>;              // define query (none here)

export type CreateIdentityProps = TransportAxiosRequest<CreateIdentityBody, CreateIdentityParam, CreateIdentityQuery>;
export type CreateIdentityReturn = Promise<{ name: string; createdAt: string }>; // define return
```

- Functions are declared with an explicit `this: <Resource>Client` parameter.
- Don't catch errors here just to log them. `defaultInterceptors` logs every failure once and rethrows it, so the store action or controller that made the call can handle it. Interceptors you pass to a client replace the default ones, so their `handleError` must also log and rethrow.
- Never log `requestProps`. Bodies can hold passwords and tokens.
- Body/Param/Query are always declared. An empty one is `Record<never, never>`, not `{}`, which `@typescript-eslint/no-empty-object-type` reports. `TransportAxiosRequest` turns empty ones into optional `undefined` fields so callers don't have to pass them.
- The `Return` type is a `Promise`, so pass `Awaited<…Return>` to the axios method. Without `Awaited`, `data` is typed as a `Promise`.
- Path params interpolate into the URL string (`` `/${param.id}` ``); query goes in `{ params: query }`.
- Return types should match the OpenAPI schema in `base/schemas/<api>.types.ts`; reference `components['schemas']['X']` from there when available rather than retyping.

**`requests/index.ts`** — collects the functions and exposes two namespaces:

```ts
export const identityRequests = { get, post, del };
export namespace IdentityRequestsProps { export type GetIdentity = GetIdentityProps; /* … */ }
export namespace IdentityRequestsReturn { export type GetIdentity = GetIdentityReturn; /* … */ }
```

**Adding a new endpoint — checklist**

1. Update `base/schemas/<api>.json` and regenerate `<api>.types.ts` if the spec changed.
2. If it's a new resource path, create `REST/<api>/<resource>/` with `index.ts` + `requests/`, and register it in `REST/<api>/index.ts`.
3. Add `requests/<method>.ts` with the function and its four types.
4. Register the function and types in `requests/index.ts`, then add the method to the client class.
5. Call it from a store action or a multiStateFunction via `transports.<api>.<resource>.<method>(...)`. Transports are never called from anywhere else: not from `app/`, screens, components, or controllers. A controller that needs data calls the store action.

---

## 5. `components/` folder

Grouped by **kind**, not by feature. Each file name carries its kind as a suffix.

```
components/
  buttons/       <Name>.button.tsx        + index.ts re-exporting the common ones
  typography/    <Name>.text.tsx          + index.tsx exporting Body, Title, Heading, …
  inputs/        <Name>.input.tsx, Inputs.types.ts, index.tsx
  modals/        <Name>.modal.tsx  or  <Name>/ folder (see below); Base.modal.tsx; index.ts
  flatlists/     <Things>.flatlist.tsx    list wrappers that own FlatList config
  renderItems/   <Thing>.renderItem.tsx   the row/card rendered by a flatlist
  headers/       <Name>/ { <Name>.header.tsx, index.ts }
  layouts/       <Name>.layout.tsx  or  <Name>.layout/ folder with controller/
  gestures/      <Name>.gesture.tsx       gesture-handler wrappers
  animations/    library/ <name>.animation.ts, Animation.types.ts
  providers/     App.providers.tsx        the single provider tree mounted in app/_layout.tsx
  wrapped/       thin wrappers around third-party components (ImageWithLoader, PressableImage)
  svgs/          custom artwork react-native-svg-icons doesn't have (e.g. illustration/) — one component each, props { size?, color? }
  __tests__/
```

Rules:

- **Simple component = single file** `<Name>.<kind>.tsx` with a default export named `<Name><Kind>` (`PrimaryButton`, `JournalsFlatlist`, `EntryRenderItem`).
- **Component with logic = folder** `<Name>/` (or `<Name>.<kind>/`) containing `<Name>.<kind>.tsx`, `index.ts` re-export, `<name>.styles.ts`, and either `<name>.controller.ts` or a `controller/` folder split into `state.tsx` / `callbacks.tsx` / `effects.tsx` / `index.tsx` — exactly the same controller pattern as screens (§2.6). Props types are declared in the controller file and imported by the component.
- Folder `index.ts` re-exports the default: `import X from './X.modal'; export default X;`.
- Category `index.ts` files (`buttons/index.ts`, `typography/index.tsx`, `modals/index.ts`) export the widely-used members as named exports so screens can `import { PrimaryButton } from '@components/buttons'`. Less common ones are imported by full path.
- Flatlists receive data and callbacks via props; they never read stores. RenderItems receive one item plus callbacks; they may add haptics or local memoization but no store access.
- Modals are built with `@shaquillehinds/react-native-bottom-sheet`, following its `rules/AGENT_RULES.md`. When you touch a modal that isn't, replace it.
- A modal's wrapper and its `*Content` component go in the same `<Name>.modal.tsx`. If the modal needs a controller, `*Content` calls it, because the wrapper runs on every render of the parent.
- Modals that are global (shown from many screens) are mounted once in the relevant `_layout.tsx` and toggled via a store flag (`showXOptionsModal` / `setShowXOptionsModal`). Modals local to one screen are mounted in that screen and toggled via controller state (`show` / `setShow`). Move them into a controller isolate (`render-isolate.rules.md` §3b) when the screen is expensive to re-render, such as one with long lists, or has several modals. Either way, form fields and other state used inside the modal live in the modal's `*Content` component, never in the screen.
- Typography and button components are thin wrappers over the essentials package (`BaseText`, `BaseButton`) that inject theme colors. Add new variants there rather than styling raw primitives in screens.
- Icons use `SvgIcon` from `@shaquillehinds/react-native-svg-icons`, following its `rules/AGENT_RULES.md`. When you touch an SVG icon that doesn't, replace it. Only artwork the package doesn't have gets a component in `svgs/`; it accepts `{ size?: number; color?: string }`, applies `normalize(size || 24)`, and lives in the sub-folder matching its style.
- Components import from `@store/state/<domain>/<domain>.model` for entity types, never from `store/local`.
- **Component styles:** a simple single-file component keeps its `StyleSheet.create` at the bottom of the file. A folder component puts it in `<name>.styles.ts`, default-exported, next to the view. Shared fragments go in `styles/`.

---

## 6. Cross-cutting conventions

- **TypeScript strict.** Type props with `type XProps = { … }` (or `interface` when extending a package props type). Use `PropsWithChildren<>` where children are accepted.
- **Global ambient types** (entity aliases, theme tokens, utility generics) live in `@types/*.d.ts` and are used without import. Domain models still live in `store/state/<domain>/<domain>.model.ts`; a `.d.ts` may alias them for convenience.
- **Data flow:** `transports` / `store/local` → `store/state` → controller → screen/component JSX. Never skip a layer upward (a screen or controller calling a transport, a component reading MMKV).
- **Navigation:** `useRouter()` from expo-router in controllers; `router.push('/segment/[id]')` with real values interpolated. Route params are read with `useLocalSearchParams` in the controller's state.
- **Side-effect UI** (notifications, confirmations, haptics) is triggered from controllers/callbacks, not from JSX inline handlers.
- **Encryption / parsing / validation** helpers are pure functions in `utils/` and are called from store actions or controllers.
- **Never** leave `console.log` debugging in committed code; the one log that belongs there is the `console.error` in the transport interceptors' `handleError` (§4). Don't use `console.dir`: it never shows in Metro's terminal or in logcat.
