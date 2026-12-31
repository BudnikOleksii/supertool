# A person records several dishes in a row

Depends on: 04-dishes-screen, 06-day-screen

## What

The diary takes dishes, not only plain calories. The person picks a dish, types the quantity and saves, and the form is ready for the next one. The dishes they record most are at the top, and a dish that is not in the list yet is added on the spot. This is what makes an evening take 2 to 3 minutes.

## Behaviour

1. The form of the diary has two ways to record: a dish, or a plain number of calories. It opens with the dish when the person has at least one, otherwise with the plain calories. After a save it stays with the way that was used.
2. The dish field opens a list with a search by name. Every option shows the name and the calories with the measure, so two dishes with the same name can be told apart.
3. Dishes with entries dated today or in the 30 days before it come first: the one with the most entries at the top, and when equal, the one with the latest entry. All other dishes follow by name.
4. The quantity field follows the dish: "Portions" with the value 1 for a dish per portion, "Grams" without a value for a dish per 100 g. As soon as the quantity is valid, the form shows the calories that it gives.
5. After the save the entry is in the list of the day, the total grows, the form has no dish and no quantity, and the focus is on the dish field.
6. "New dish" in the form asks for the name, the measure and the calories, and for the quantity eaten. One save stores the dish in the list of dishes and records it for the day that is shown.
7. When the dish of behaviour 6 is stored but the entry is not, a message says so, the new dish is chosen in the form with the typed quantity, and the next save records the entry without a second dish.
8. A person without dishes sees "New dish" and the plain calories, and the hint of an empty day names both.
9. When the chosen dish was deleted in the meantime, a message says that it no longer exists, nothing is recorded, and the list no longer offers it.
10. The checks of the fields, the message of a failed request and the protection against a double click are the same as for plain calories. The bounds of a new dish are those of the page "Dishes".

## Acceptance criteria

1. Each behaviour has a test. The order of behaviour 3 is tested against a real database, with an entry of 30 days ago that counts and one of 31 days ago that does not.
2. An e2e test records three dishes in a row with the keyboard alone and sees the right total.
3. An e2e test starts with an account without dishes, records a new dish in the diary, and finds it on the page "Dishes".
4. The calories that the form shows before the save are the calories of the stored entry. A test compares both for a result of exactly half a calorie.
5. A person with more dishes than one page of the API holds can find each of them in the dish field.
6. Every text exists in English and in Ukrainian.
7. New or changed components have their stories in Storybook, and the page was looked at in both themes, on a wide and on a narrow screen.
8. The generated client is up to date, and `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Changing or deleting a dish in the diary: that stays on the page "Dishes".
- Recording the same food for several days at once, or copying a day: not planned.
- The limit: `08-daily-limit`.

## Notes

- Capabilities: `docs/specs/food-diary/spec.md`, and `docs/specs/dishes/spec.md` for the order.
- Risky path: `openapi.json`, because the API gets the new order of the dishes, so the pull request waits for the owner.
- The 30 days of behaviour 3 count back from today in the time zone of the API, not from the day that is shown.
- The calculation exists in the API since `05-diary-entries-api`. Two copies would drift: move it to `packages/shared/core/src/primitives/`, which the API and the frontend share.
- `Combobox` in `packages/shared/ui/src/combobox/` has the search and the keyboard. `CategoryPicker` in `packages/entities/src/category/ui/` is an example of a field that shows more than a name.
