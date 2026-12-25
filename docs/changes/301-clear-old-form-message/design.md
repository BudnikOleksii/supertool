# Design

## Problem

The state of `useActionState` changes only when an action ends. A reset that goes through its dispatch waits in the same queue, so it cannot show before the next request ends, and a submit that breaks a rule of a field dispatches nothing.

## Decision

Keep `useActionState` (the rule for forms in `apps/money-tracker/AGENTS.md`) and remember which result the user has already answered with a new submit:

```ts
const [dismissedState, setDismissedState] = useState<ActionState>(INITIAL_ACTION_STATE);
const visibleState = state === dismissedState ? INITIAL_ACTION_STATE : state;
```

The submit handler of the form calls `setDismissedState(state)` before `handleSubmit`, so before the fields are checked and outside `startTransition`. The form renders `visibleState`.

- The comparison is by identity. Every answer of a server action is a new object, so a second failure with the same code is shown again without another reset.
- A test must therefore return a new object for each request. `mockResolvedValue` with one object for two requests would hide the second message.
- In `use-category-form.ts` the effect that calls `onSuccess` keeps reading the raw `state`, so the navigation after a save does not change.

The two lines stay in each of the three hooks: a slice does not import another slice, and a shared hook is outside this story.

## Rejected

- **A boolean "the message is hidden":** it needs a second reset when the request ends, and that reset has to land in the same render as the result.
- **`useState` and an async transition instead of `useActionState`,** as in the delete dialogs: it goes against the rule for forms and changes how two quick submits are queued.
