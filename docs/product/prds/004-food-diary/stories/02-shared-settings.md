# A person changes the shared settings in Health and Food

Depends on: 01-empty-app-in-tools-list

## What

Health and Food gets the page "Settings" with what belongs to the account and not to one tool: the name, the language, the password and the deletion of the account. The currency stays in the settings of Money Tracker, because it means nothing in a food diary. The dialog that deletes the account says in both tools that the data of both is lost.

## Behaviour

1. "Settings" in the sidebar and in the user menu of Health and Food opens its settings page. A visitor without a session is led to the sign-in page.
2. The page shows the first name, the last name and the language in one form, then the change of the password, then the deletion of the account. It shows no currency, and no text on it mentions one.
3. When the person saves the form, the names and the language are stored for the account, and Money Tracker shows them on the next page that opens. The stored currency does not change, also when none was chosen yet.
4. The rules and the messages of the form, of the password and of the deletion are the same as in Money Tracker.
5. A person who has not finished the onboarding of Money Tracker can use this page, and their onboarding stays unfinished.
6. In both tools the text of the settings page and of the dialog about the deletion says that it removes the account and all data of Money Tracker and of Health and Food, and that it cannot be undone.
7. After the deletion the sign-in page of the tool in which it was started is shown, and the other tool shows its sign-in page on the next page that opens.
8. The settings page of Money Tracker keeps its currency field and everything else but the texts of behaviour 6.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers behaviour 4 or 8 for the shared components counts.
2. A test saves the form in Health and Food for a person without a currency, and for one with a currency, and shows that the request contains no currency.
3. An e2e test changes the name in Health and Food and finds the new name in the frame of Money Tracker.
4. An e2e test deletes an account in Health and Food and cannot sign in with it in Money Tracker.
5. Every new or changed text exists in English and in Ukrainian.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The daily limit. It is set in the diary: `08-daily-limit`.
- Changes of the API: `PATCH /api/v1/users/me` already accepts a request without a currency.

## Notes

- Capability: `docs/specs/settings/spec.md`.
- No risky path is touched.
- The parts exist: `SettingsScreen` in `packages/surfaces/src/settings/`, `ProfileForm` in `packages/features/src/profile/`, `ChangePasswordForm` and `DeleteAccountSection`. `updateProfileSchema` treats the currency as optional.
- Trap: the settings page of Money Tracker uses `requireOnboardedProfile`, which leads to the onboarding. Health and Food needs a guard that asks for a session only.
