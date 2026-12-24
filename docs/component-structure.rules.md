# Component Design Pattern

Any component that owns state, callbacks, or effects is built as a folder with a view, a styles file, and a controller. The controller starts as a single file and is split into three files that compose in a fixed order once it grows. This pattern is not specific to screens — it applies to any stateful component.

## Folder layout

Standard (single-file controller):

```
<Name>/
├── index.tsx                  # re-export only
├── <Name>.tsx                 # view (JSX only)
├── <name>.styles.ts           # StyleSheet only
└── <name>.controller.ts       # all hooks, state, callbacks, effects (.tsx for screens)
```

Large (split controller):

```
<Name>/
├── index.tsx                  # re-export only
├── <Name>.tsx                 # view (JSX only)
├── <name>.styles.ts           # StyleSheet only
└── <name>.controller/
    ├── index.tsx              # composes state → callbacks → effects
    ├── state.tsx              # hooks, selectors, local state, derived values
    ├── callbacks.tsx          # event handlers
    └── effects.tsx            # side effects
```

- One component per folder. The exception is a bottom sheet: its wrapper and its `*Content` component share the view file, and `*Content` is the one that calls the controller.
- Split the controller when it passes roughly 80–100 lines or mixes many effects with many handlers. Below that, keep it in one file.
- A split controller always has all three files, even if one is nearly empty.

## Naming

- View file: PascalCase (`Entry.tsx`). Styles and controller: camelCase (`entry.styles.ts`, `entry.controller.ts` or `entry.controller/`).
- Single-file controller function: `use<Name>Controller`.
- Split controller functions: `use<Name>Controller`, `use<Name>State`, `use<Name>Callbacks`, `use<Name>Effects`.
- The `use` prefix is required, because these functions are hooks. Without it, React Compiler caches the call after the first render, so the component stops updating and nothing is logged. File names don't take the prefix.
- In a split controller, `state.tsx` and `callbacks.tsx` each export a type alias derived from their return value: `<Name>StateReturn`, `<Name>CallbacksReturn`. These are the only types passed between controller files. Never hand-write them.

## `index.tsx`

Imports the view and re-exports it as default. Nothing else.

## View (`<Name>.tsx`)

The view is a pure function of what its controller returns.

- First line of the body calls the controller: `const controller = use<Name>Controller();` (single file) or `const { state, callbacks } = use<Name>Controller();` (split). This is the only hook call in the view.
- If the controller returns a ref, destructure it on the next line and pass the variable: `const { inputRef } = state;`, then `ref={inputRef}`. This is the only other statement allowed before the returns. Writing `ref={state.inputRef}` makes `react-hooks/refs` report every other `state.x` in the view.
- No other hooks, no store access, no routing, no business logic.
- JSX conditions may only read controller state. Props may only reference values, setters, and handlers returned by the controller, or `styles`.
- Alternate render modes (loading, locked, sub-view) are early returns before the main return, in order of precedence.
- Inline arrow functions in props are allowed only when they are a single call to a setter or ref method. Anything with a condition, an `await`, or multiple statements goes in the controller (`callbacks.tsx` when split).
- Dynamic styles are computed in the controller (`state.tsx` when split) and applied as `style={[styles.x, controller.xStyle]}` or `style={[styles.x, state.xStyle]}`.

## Styles (`<name>.styles.ts`)

- One `StyleSheet.create` call, exported as default.
- Static values only. Anything that depends on state or props belongs in the controller (`state.tsx` when split).

## Single-file controller (`<name>.controller.ts`)

The default for any component whose controller stays under roughly 80–100 lines.

```ts
export default function use<Name>Controller() {
  const [show, setShow] = useState(false);
  const items = use<Domain>(state => state.items);

  useEffect(() => { /* … */ }, []);

  const onItemPress = (item: Item) => { /* … */ };

  return { show, setShow, items, onItemPress };
}
```

- Owns every hook, store selector, derived value, handler, and effect for the component.
- Returns one flat object exposing every value, setter, and handler the view needs. No nesting, no spreading.
- The split-controller rules on what the code does still apply: one store field per selector, one concern per `useEffect`, no handler logic defined inside an effect, guard clauses first, user-facing feedback triggered from handlers.
- When it outgrows one file, move to the split form below.

## Split controller (`<name>.controller/`)

### `index.tsx`

```ts
export default function use<Name>Controller() {
  const state = use<Name>State();
  const callbacks = use<Name>Callbacks(state);
  use<Name>Effects(state, callbacks);
  return { state, callbacks };
}
```

- Order is fixed and dependencies flow one way: `state` → `callbacks(state)` → `effects(state, callbacks)`.
- Effects return nothing.
- Returns exactly `{ state, callbacks }`.
- No logic beyond these three calls.

### `state.tsx`

The only place hooks live, other than `useCallback` in callbacks and `useEffect` in effects.

Contains, in order:

1. Route / navigation params.
2. Local `useState` pairs.
3. Custom hooks.
4. Store selectors — one field per call, never a whole store.
5. Derived values via `useMemo`, including dynamic style objects.
6. A single flat `return { ... }` exposing every value, setter, and store action that callbacks, effects, or the view will need.

Rules:

- No `useEffect`.
- No handler functions.
- Return a flat object — no nesting, no spreading.
- End ref names in `Ref` (`inputRef`, `saveTimerRef`). The lint rules use the name to recognise a ref.
- Export `type <Name>StateReturn = ReturnType<typeof use<Name>State>`.

### `callbacks.tsx`

- Signature: `export default function use<Name>Callbacks(state: <Name>StateReturn)`.
- Handlers read from `state` and mutate only through `state` setters or store actions.
- To write a ref, destructure it first: `const { saveTimerRef } = state;`, then `saveTimerRef.current = …`. Set a Reanimated shared value with `state.offset.set(y)`. `react-hooks/immutability` rejects `state.saveTimerRef.current = …` and `state.offset.value = …`, because `state` is a hook argument. The same applies in `effects.tsx`.
- The only hook permitted is `useCallback`. Use it when a handler is passed to a child as a prop or appears in an effect dependency array; plain functions are fine for handlers only invoked locally.
- Callbacks may call other callbacks in the same file.
- Guard clauses first, then act.
- User-facing feedback (notifications, haptics, alerts) is triggered here, not in effects or the view.
- Returns an object of handlers. Export `type <Name>CallbacksReturn = ReturnType<typeof use<Name>Callbacks>`.

### `effects.tsx`

- Signature: `export default function use<Name>Effects(state: <Name>StateReturn, callbacks: <Name>CallbacksReturn)`.
- Only `useEffect` calls. No state, no return value.
- One concern per `useEffect`.
- Async work is wrapped in an immediately invoked async function inside the effect.
- Effects may call callbacks but never define handler logic themselves.

## Where does it go

For a split controller. In a single-file controller, everything marked `state.tsx`, `callbacks.tsx`, or `effects.tsx` goes in `<name>.controller.ts`.

| Concern | File |
|---|---|
| Read params, store values, device metrics | `state.tsx` |
| Local UI state | `state.tsx` |
| Compute a value or style from state | `state.tsx` (`useMemo`) |
| Respond to a user action | `callbacks.tsx` |
| Load data on mount or when inputs change | `effects.tsx` |
| React to lifecycle or external changes | `effects.tsx` (calling a callback) |
| Notifications, haptics, alerts | `callbacks.tsx` |
| Conditional rendering | `<Name>.tsx` |
| Static layout and typography | `<name>.styles.ts` |

If a piece of code doesn't fit one row, split it until each part does.

## Reject

- A controller function without the `use` prefix.
- A view that calls any hook other than its controller.
- A split controller's `index.tsx` with anything beyond the three composition calls.
- Handler logic defined inline inside `useEffect`.
- Hand-written interfaces where `ReturnType` should be used.
- A store hook called without a selector.
- Nested or spread objects in the return of `state.tsx` or a single-file controller.
- A single-file controller well past 80–100 lines, or one mixing many effects with many handlers.
- A split controller with fewer than three files.
