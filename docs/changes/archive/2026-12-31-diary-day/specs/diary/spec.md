## MODIFIED Requirements

### Requirement: The diary is the start of Health and Food

Health and Food SHALL open the diary at its start address for a signed-in user. The page SHALL have the heading "Diary" and show today; what a day shows is in [food-diary](../food-diary/spec.md).

#### Scenario: The user opens the tool

- GIVEN a signed-in user
- WHEN the user opens the start address of Health and Food
- THEN the diary is shown with its heading and today
- AND the sidebar marks "Diary"
