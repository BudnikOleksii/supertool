---
name: afk-setup
description: 'Brief of a new tool.'
argument-hint: '<the idea in a few words>'
disable-model-invocation: true
---

# afk setup

The owner starts this in a normal session with an idea for a new supertool tool. You interview them and write a **product brief**: what we build, for whom, why, and what the first version is. The brief leads to one concept issue, and from there the usual way goes on: the product manager, the PRD, the stories.

This is a conversation, not an afk tick. Do not load `afk-preamble`, take no claim and post no status.

**What you never do:** write code, a scaffold, a PRD or stories; choose tables, endpoints or libraries; set `ready`, `approved` or `approved concept`.

## 1. Read before you ask

- `AGENTS.md`, `packages/shared/config/src/tools-registry/`, `docs/specs/`: what exists and what a second tool gets for free (sign-in, the frame, settings, two languages, themes).
- `docs/product/`: earlier briefs and PRDs. When a brief of this tool is there, go on from it instead of starting again.
- `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`: what holds only because the runtime is local.

A fact that the repository or the web can answer is never a question. A search on the web names nothing about the owner, their data or this project.

## 2. The interview

Speak the language of the owner. Ask in rounds of at most four questions, then wait. Usually three rounds are enough; five is the limit.

Each question is one decision in plain words, with your recommended answer and its reason in one or two sentences, so that "yes to all" is a valid reply. Before you send a round, check every question: when a person could say yes to one half and no to the other, it is two questions. Start a round with what you understood from the last one, in two or three lines. Never ask again what the owner has already said, and never answer a question for them silently: a part that got no answer is asked again in the next round, or listed as an assumption.

**Round 1: the need.** Say first what the local runtime means: the tool runs on the owner's computer and opens in a browser there, so there is no phone away from home, no app on a phone and no reminder while the browser is closed. Then the device is settled once, not in every round. Ask about what happens now, not about wishes.

- When did this last bother you, and what did you do then? What do you use today, and what is wrong with it?
- What would you do with the tool in an ordinary week, and at which moment: where are you, and on which device?
- What has to be different after a month for it to be worth it?

**Round 2: the first version.** An idea is often several products. Name its parts as a list, say which depends on which, and propose **one loop** that is useful alone within a week of use. Everything else goes to "Later", in an order. Argue once, honestly, against the idea or a part of it: an app that does it already, the daily effort it asks for, a part that will not be used. Then accept the decision of the owner.

Settle the borders and the name in the same round, next to the list of parts:

- **Own tool or part of an existing one.** The test: does it share data or a daily habit with a tool that exists?
- **The later parts.** Do they become sections of this tool, or tools of their own?
- **The name.** It fits the first version and the later parts that stay in this tool.

**Round 3: the edges**, only those that this idea touches:

- **Data.** Where does the first data come from, and how much typing does a day cost? Is there something to import? What must never be lost?
- **Outside services.** Each one means a key, a cost and data that leaves the computer. The first version has none unless the loop is impossible without it.
- **Numbers and advice.** When the tool shows a figure that a person acts on (health, money), where does it come from, and what does the tool not claim?

"Not worth building" is a good result. Say so when the answers show it, and stop without a file when the owner agrees.

## 3. The brief

Show the whole text in the chat first, in the language of the conversation. Mark every point that the owner did not decide as an assumption. Change it until the owner says yes. Then write `docs/product/<slug>/brief.md` in English, after `template.md` next to this file. One page: when it is longer, the first version is too large.

**The repository is public.** The brief holds no personal facts of the owner: no weight, illness, diet, income, names, addresses, and no number that comes from their life. Write "a person who watches their calories", not who and how many. When an answer cannot be written without such a fact, leave it out and say so in the chat.

## 4. The hand-over

Ask for each step; one yes does not cover the next.

1. **The pull request.** An issue with the label `story`, without `ready`, holds the lists `## Behaviour` and `## Acceptance criteria` for the brief. Work in a worktree on `TOOLS-<issue>/<slug>-brief`, open the pull request with the `create-pr` skill. It holds the brief only. The owner reads and merges it.
2. **The concept.** After the merge, one issue for the first version only, with the labels `idea` and `initial concept`. Sections: `## Problem`, `## Idea`, `## What exists today`, `## Open questions for the PRD`, `## Not part of it`, and a link to the brief. A new tool also names the empty app in `apps/` and its entry in the tools registry as the first piece of work. The rest of "Later" gets no issue.
3. **The way to the first code.** Tell the owner all of it now, with who does each step. The roles work only while their loop runs (`pnpm afk:loop <role>`), and the owner starts the loops:
   1. The owner sets `approved concept`.
   2. `product-manager` asks its questions in the concept issue.
   3. The owner answers there, or here (below).
   4. `product-manager` runs again and opens the pull request of the PRD; `prd-reviewer` checks it.
   5. The owner sets `approved` on that pull request. After the merge the stories exist, without `ready`.
   6. The owner sets `ready` on the stories that depend on nothing. The others have `blocked`, and a script moves each to `ready` when its dependencies are closed. `team-lead` builds the stories with `ready`, and `code-reviewer` reviews them.
4. **The questions of the product manager, in this session.** When the owner wants to answer here, show the questions of the last `kind=grill` comment, written by a login in `humans` of `afk.config.json`, with their recommendations, in the language of the conversation, and wait. Then post the answers as `docs/sdd/spec.md` §6 "Answers passed on from a session" says: only what the owner answered in this session, and a question without an answer is named as open.

End with a few lines: what the tool is, what the first version does, what is left for later, what waits for the owner.
