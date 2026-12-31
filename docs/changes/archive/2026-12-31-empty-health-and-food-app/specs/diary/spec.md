## ADDED Requirements

### Requirement: The diary is the start of Health and Food

Health and Food SHALL open the diary at its start address for a signed-in user. The page SHALL have the heading "Diary" and one sentence that says that nothing can be recorded yet. The sidebar SHALL show "Diary" as its only page.

#### Scenario: The user opens the tool

- GIVEN a signed-in user
- WHEN the user opens the start address of Health and Food
- THEN the diary is shown with its heading and its sentence
- AND the sidebar marks "Diary", its only page
