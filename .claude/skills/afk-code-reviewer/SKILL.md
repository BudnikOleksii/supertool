---
name: afk-code-reviewer
description: 'STUB until SDD-06. One afk code-reviewer tick for the runner check of SDD-03: reads the queue and reports the PR it would review; posts nothing. Invoked as /afk-code-reviewer <agent-id> by pnpm afk:loop.'
---

# afk code reviewer (stub)

This is a stub that exists only so `pnpm afk:loop code-reviewer --once` can prove the runner end to end (card SDD-03). The real reviewer is card SDD-06, which replaces this file.

The agent id is: $ARGUMENTS

1. Load the `afk-preamble` skill and follow it.
2. Run `pnpm afk:queue code-reviewer --agent <agent-id>` and read its JSON.
3. If `item` is `null`, print `Queue empty.`. Otherwise print one line: `Would review PR #<number> "<title>" at <headSha>.`
4. Do nothing else: do not check out code, do not post or edit comments, do not move labels, do not push.
5. End with exactly this last line:

AFK-NEXT: idle
