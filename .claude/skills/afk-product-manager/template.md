# Template of a PRD

`pnpm afk:prds check` reads these headings (spec §9.5). Keep them as they are; the other headings may be left out when they are empty.

## `docs/product/prds/<NNN>-<slug>/prd.md`

```markdown
# <Name of the feature>

Concept: #<n>

## Problem

<who has it, when, what it costs them>

## Goals

- <what a user can do afterwards>

## Non-goals

- <what is left out, and why or until when>

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | <question> | <answer> | owner, comment <id> |

## Assumptions

- <a question nobody answered, and the recommended answer that was taken>

## How it works

<the feature from the user's side: the flow, the states, the edge cases, what happens to existing data>

## Architecture impact

<"None", with the reason; or what changes, and the section of the architecture document this pull request edits>

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-<slug>` | <what works after it> | none |
```

## `docs/product/prds/<NNN>-<slug>/stories/<NN>-<slug>.md`

```markdown
# <Result of the story, as the title of the issue>

Depends on: <NN>-<slug>, <NN>-<slug>

## What

<two to five sentences: what is built and for whom>

## Behaviour

1. <trigger and result>

## Acceptance criteria

1. Each behaviour has a test.
2. <a check with a yes or no answer>
3. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- <what a reader could expect here, and which story has it>

## Notes

- Capability: `docs/specs/<capability>/spec.md`.
- <risky paths, traps, existing code to use>
```

Leave the line `Depends on:` out when there is no dependency. It names story files of the same PRD, never issue numbers.
