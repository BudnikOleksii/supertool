# Health and Food

Status: brief, 2026-12-31

## In one sentence

For a person who watches their calories but does not want to spend long on writing them down, it shows in a few minutes a day how much they have eaten and how much is left of their own limit.

## Problem

The person does not know how much they have already eaten today and guesses. Ready-made apps count it, but recording every dish takes long, so the diary is abandoned.

## An ordinary week

- **Every evening, on a computer:** records everything eaten that day, 2 to 3 minutes.
- **During the day, when the computer is near:** records one dish, a few seconds.
- **Once a week, on a computer:** looks at which days stayed within the limit, one minute.

## The first version

1. Add an own dish once: a name and the calories per portion or per 100 g.
2. Record several dishes in a row; recent and frequent ones are at the top.
3. Record one-off food as a plain number of calories.
4. Set a daily limit and see how much is eaten and how much is left.
5. Correct or delete an entry, or fill in a past day.
6. See the week: which days are recorded and which stayed within the limit.

## Worth it when

After a month:

- at least 5 days out of 7 are recorded;
- the person can see at any time whether they are within the limit this week.

## Later

In this order. These parts become sections of the same tool, not tools of their own.

| Part | Why not now | What has to be true first |
|---|---|---|
| Recipes: how to cook, with calories from the ingredients | The diary is useful without them | Nothing any more: the owner started them on 2027-01-01, before a month of the diary (PRD 006) |
| PWA for the phone | Needs HTTPS and access away from home | It is decided where the app runs |
| Reminders near and over the limit | They have to reach the phone | The PWA exists |
| Recipes saved through Claude or an AI chat | An outside service, and nowhere to save to yet | Recipes exist |
| Activity | A watch usually counts it already | There is a way without typing it in |
| Export of the diary | Little data at first | A few weeks of entries |
| Shopping list | Builds on recipes | Recipes are in use |
| Stock of food at home | Needs constant upkeep | The shopping list is in use and lacks exactly this |

## Not planned

The tool does not suggest a limit, gives no medical advice and does not add burned calories to the limit.

## Limits

Web on a computer, local runtime, no outside services and no ready-made food database. The person enters the calories and the limit, so a total is only as exact as their figures.

## Decisions

| # | Question | Answer |
|---|---|---|
| 1 | Where to start? | A food diary with a daily limit |
| 2 | A ready-made app or an own one? | An own one |
| 3 | Which device? | A computer; the phone comes with the PWA |
| 4 | Is activity in the first version? | No |
| 5 | Where do the calories come from? | The person enters them; calories only, no protein, fat or carbohydrates |
| 6 | Do past days change when a dish or the limit changes? | No |
| 7 | A tool of its own? | Yes, one for all the parts, separate from Money Tracker |
| 8 | What is it called? | Health and Food |

## Assumptions

- A small set of dishes covers most of the week. If not, recording will be slow.
- The order of the table "Later".
