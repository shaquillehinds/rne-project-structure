# Render Isolate — rules for AI coding agents

Applies to: React Native / React components in this codebase. Drop this into `CLAUDE.md`, `.cursor/rules/`, `AGENTS.md`, or equivalent.

Package: `@shaquillehinds/react-native-essentials` (exports `useIsolateRef`, `useIsolateObservables`, `IsolateRefDependant`, and the `IsolateRef*` types).

---

## 1. The principle

A component should only re-render because of state **it needs to display**. When a big component (a screen, a list, a form) holds state that only a few descendants care about, that state does not belong in the big component. Move the state — and the hooks, effects, and subscriptions that drive it — into a small child called a **render isolate**, and mount that child inside the parent's tree.

The parent becomes a stable shell. The isolate does the churning.

Before you add `useState`, a store selector, or a `useEffect` to a component, ask: **who actually reads this?** If the answer is "a header", "a tracking call", or "nobody in this render tree", it goes in an isolate. Modals follow the threshold in section 2.

---

## 2. When to isolate (triggers)

Create a render isolate whenever any of these are true:

- State changes frequently (scroll offset, gesture values, timers, live/streaming data, text input, drag position) and the parent has other children that don't use it.
- A side effect needs to react to state (analytics, store syncing, navigation listeners, header visibility) but renders **no UI**.
- A screen has modals or sheets and is expensive to re-render, such as one with long lists, or has several modals. On any other screen, keep `show` / `setShow` in the screen's controller, because the flag only re-renders the screen when the modal opens or closes.
- Toasts or overlays are toggled from many places (list items, menus, buttons) but the parent screen never needs to know they're open.
- A store selector or context value would otherwise re-render a large tree when only one leaf needs the value.
- You find yourself adding `useMemo`/`useCallback`/`React.memo` in bulk to stop a parent from thrashing. That is a signal the state is in the wrong place, not a signal to memoize harder.

Do **not** isolate when the state is displayed by the parent itself or by most of its children — that's just normal component state.

---

## 3. The three forms

### 3a. Side-effect isolate (renders nothing)

Owns hooks/effects/store subscriptions. Returns `<></>`. Mount it anywhere in the parent's JSX.

```tsx
// components/renderIsolates/HideMainHeader.renderIsolate.tsx
export default function HideMainHeaderRenderIsolate({ hide }: { hide: boolean }) {
  const isFocused = useIsFocused();
  const setHideMainHeader = useApp(s => s.setHideMainHeader);

  useEffect(() => {
    setHideMainHeader(hide);
    return () => setHideMainHeader(false);
  }, [hide]);

  return <></>;
}

// In the screen:
<HideMainHeaderRenderIsolate hide={isEditing} />
```

Use for: analytics identify/view events, store→store syncing, navigation/state listeners, keyboard listeners, focus/blur reactions, anything "fire on change, render nothing".

The screen no longer subscribes to `useIsFocused()` or the store slice, so it stops re-rendering on those changes.

### 3b. Controller isolate (owns state, exposes an imperative handle)

Owns the state for a piece of UI (usually modals) and renders that UI. Exposes setters/actions through `useImperativeHandle`. The parent holds a ref and drives it imperatively — the parent never re-renders when the modal opens, closes, or its form fields change.

```tsx
// components/renderIsolates/controllers/TestsListModalController.renderIsolate.tsx
export type TestsListModalControllerControl = {
  setTest: React.Dispatch<React.SetStateAction<Test | undefined>>;
  setShowEditModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowShareModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShareData: React.Dispatch<React.SetStateAction<ShareData | null>>;
};
export type TestsListModalControllerRef = React.RefObject<null | TestsListModalControllerControl>;

export default function TestsListModalController({
  ref,
  mutate,
  showToast,
}: {
  ref: TestsListModalControllerRef;
  mutate: () => void;
  showToast: ShowToast;
}) {
  const [test, setTest] = useState<Test>();
  const [showEditModal, setShowEditModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareData, setShareData] = useState<ShareData | null>(null);

  useImperativeHandle(ref, () => ({ setTest, setShowEditModal, setShowShareModal, setShareData }), []);

  return (
    <>
      <EditNameModal visible={showEditModal} onClose={() => setShowEditModal(false)} /* ... */ />
      {shareData && <ShareLinkModal visible={showShareModal} /* ... */ />}
    </>
  );
}

// In the list/screen:
const modalRef = useRef<TestsListModalControllerControl>(null);
// ...from a list item's menu:
modalRef.current?.setTest(test);
modalRef.current?.setShowEditModal(true);
// ...at the bottom of the JSX:
<TestsListModalController ref={modalRef} mutate={mutate} showToast={showToast} />
```

Use for: modals/sheets that meet the threshold in section 2, overlays, any UI that is *commanded* from elsewhere rather than *derived* from parent state. Pass the ref down to whatever needs to trigger it (menu views, list items).

Rules for controllers:
- The handle exposes **state setters and actions**, not state values. If a caller needs to read, expose a getter (`getTest: () => test`) or use 3c.
- Keep `useImperativeHandle` deps `[]` when exposing stable `useState` setters. Add deps only for closures over state.
- Pass stable callbacks/data the controller needs (`mutate`, `showToast`, theme) as props. Don't reach back up to the parent.
- React 19 style: `ref` is a regular prop. No `forwardRef` needed.

### 3c. Observable isolate (subscribe to hot values without prop-drilling)

For values that change constantly and must be **read** by specific descendants — or when a child's state must drive a **parent/sibling**. The owner of the state emits; anyone holding the ref subscribes, with an optional predicate to control exactly when they re-render.

```tsx
import {
  useIsolateRef,
  useIsolateObservables,
  IsolateRefDependant,
  type IsolateRef,
} from '@shaquillehinds/react-native-essentials';

type Obs = { scrollY: number; isDragging: boolean };

function Owner() {
  const isolateRef = useIsolateRef<Obs>();
  const { startObserving, stopObserving } = useIsolateObservables({
    ref: isolateRef,
    observables: { scrollY, isDragging },
    isObserving: true,
  });
  return (
    <IsolateRefDependant ref={isolateRef}>
      <Header isolateRef={isolateRef} />
    </IsolateRefDependant>
  );
}

function Header({ isolateRef }: { isolateRef: IsolateRef<Obs> }) {
  const { observables, stopObservation } = isolateRef.current!.useObservation({
    scrollY: (y) => y > 100, // predicate: re-render only when it returns true
    isDragging: true,        // re-render on any change
  });
  return <Title>{observables.scrollY}</Title>;
}
```

API:
- `useIsolateRef<T>()` — creates the ref. `T` is the shape of the observed values.
- `useIsolateObservables({ ref, observables, isObserving? })` — called by the **owner** of the values. Emits whenever `observables` changes while observing. Returns `{ startObserving, stopObserving }`.
- `IsolateRefDependant` — wrap consumers so they mount only once `ref.current` is populated.
- `ref.current.useObservation(subscribeTo?)` — called by the **consumer**. Each key is `true` (re-render on any change) or a predicate `(value) => boolean` (re-render only when it returns true). Returns `{ observables, stopObservation }`.
- `ref.current.get(key)` — read the latest value **without** subscribing. Use inside handlers/effects when you don't need a re-render.

Direction is flexible:
- **Parent → child:** parent owns scroll/gesture state, header/footer/child subscribes. Parent's other children untouched.
- **Child → parent/sibling:** child owns the state and calls `useIsolateObservables`; parent creates the ref, passes it down, and subscribes (or passes it to a sibling that subscribes). This is how child state changes parent state without lifting the state up.

Use predicates aggressively. `scrollY: true` re-renders every frame; `scrollY: (y) => y > 100` re-renders at a threshold crossing. Prefer `get()` over `useObservation` when a handler just needs the current value.

---

## 4. Choosing the form

| Need | Form |
|---|---|
| React to state, render nothing | 3a Side-effect |
| Own + render UI that others command (modals) | 3b Controller |
| Read a hot value in specific descendants | 3c Observable |
| Child state must drive parent/sibling | 3c Observable (child is owner) |
| Parent needs to *read* an isolate's state occasionally | 3b with a getter, or 3c `get()` |
| Parent needs to *react* to an isolate's state | 3c `useObservation` with a predicate |

Combine freely: a controller isolate can also emit observables; a side-effect isolate can subscribe to an observable ref.

---

## 5. Conventions

- **Location:** `components/renderIsolates/`. Controllers in `components/renderIsolates/controllers/`.
- **Filename:** `<Name>.renderIsolate.tsx`.
- **Export:** `export default function <Name>RenderIsolate` for 3a; `export default function <Name>Controller` for 3b. A 3b controller is a component you render in JSX, so it keeps its PascalCase name. It isn't the `use<Name>Controller` hook that a screen or component calls.
- **Controller types:** export `<Name>ControllerControl` (the handle shape) and `<Name>ControllerRef` (`React.RefObject<null | Control>`).
- **Mount point:** at the end of the parent's fragment, after the visible UI. Side-effect isolates can go anywhere; keep them together and visible so readers know they exist.
- **Props in, commands out.** Isolates receive stable props (callbacks, theme, IDs). They never receive `setState` from a parent for the purpose of pushing parent re-renders — use 3c for that.

---

## 6. Anti-patterns (reject in review)

```tsx
// ❌ A modal's form state living in the screen
const [editTitle, setEditTitle] = useState('');
// ...entire screen re-renders on every keystroke in the modal
```
→ Move it into the modal's `*Content` component, or into a controller isolate if other UI needs it.

```tsx
// ❌ Modal flags in a screen with long lists or several modals
const [showEditModal, setShowEditModal] = useState(false);
const [showShareModal, setShowShareModal] = useState(false);
```
→ Move the flags and the modal JSX into a controller isolate; drive it via ref. One modal on a light screen can keep `show` / `setShow` in the screen's controller.

```tsx
// ❌ Analytics/store effects in the screen body
useEffect(() => { mixpanel.track('view', {...}) }, [id]);
const isFocused = useIsFocused(); // now the screen re-renders on every focus change
```
→ `<MixPanelViewEventRenderIsolate ... />`.

```tsx
// ❌ Passing scrollY as a prop through three layers
<Body scrollY={scrollY}><Section scrollY={scrollY}><Header scrollY={scrollY} /></Section></Body>
```
→ Owner emits with `useIsolateObservables`; `Header` subscribes with a predicate. `Body` and `Section` never re-render.

```tsx
// ❌ Lifting child state up just so the parent can react to it
```
→ Child owns the state and emits; parent subscribes via the ref.

```tsx
// ❌ Blanket memoization to fix a thrashing parent
const A = React.memo(A); const B = React.memo(B); /* ... */
```
→ Diagnose which state is causing the thrash and isolate it. Memoize only what's left.

```tsx
// ❌ Subscribing with `true` to a per-frame value you only need at a threshold
scrollY: true
```
→ `scrollY: (y) => y > HEADER_HEIGHT`, or `get('scrollY')` inside the handler.

---

## 7. Checklist before finishing a component

1. List every `useState`, store selector, context read, and `useEffect` in the component.
2. For each, name the JSX that actually depends on it.
3. Anything that renders nothing → side-effect isolate.
4. Anything used only inside a modal → the modal's `*Content` component. Its open flag → controller isolate if the screen is expensive to re-render or has several modals, otherwise the screen's controller.
5. Anything hot that only a few descendants read → observable isolate with predicates.
6. Anything a child produces that the parent must react to → observable isolate, child as owner.
7. What remains in the component should be state that the component's own visible output depends on.
