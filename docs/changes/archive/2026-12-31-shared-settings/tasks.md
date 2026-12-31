# Tasks

Story: #462

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | `apps/e2e/src/specs/shared-settings.spec.ts` (sidebar, user menu, visitor) |
| B2 | `ProfileForm.test.tsx`, `SettingsScreen.test.tsx`, `apps/health-and-food/src/i18n/settings-messages.test.ts`, `shared-settings.spec.ts` |
| B3 | `ProfileForm.test.tsx` (the request, without a currency and with one), `shared-settings.spec.ts` |
| B4 | the existing tests of `ProfileForm`, `ChangePasswordForm` and `DeleteAccountSection`; `pnpm i18n:parity` compares the texts |
| B5 | `shared-settings.spec.ts` |
| B6 | `settings-messages.test.ts`; `pnpm i18n:parity` holds Money Tracker to the same texts |
| B7 | `shared-settings.spec.ts` |
| B8 | `apps/e2e/src/specs/settings.spec.ts`, `ProfileForm.test.tsx`, `visual.spec.ts` |

## Implementation

- [x] 1. `hasCurrency` of `SettingsScreen` and `ProfileForm`.
- [x] 2. The page, the navigation item and the messages of Health and Food; the texts of the deletion in both tools.
- [x] 3. `hasSettings` of `ToolConfig` goes away: every tool has the page.
- [x] 4. The link to the other tool always names the language (nit of the review of #472).
- [x] 5. e2e specs and living docs.
