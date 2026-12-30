# Delta: navigation

## ADDED Requirements

### Requirement: A disabled button keeps its colours

On every screen, in the light and in the dark theme, a disabled button SHALL keep its colours under the pointer and while it is pressed, in every variant of the button. An enabled button SHALL still show its colours of a hover and of a press.

#### Scenario: The pointer is on a disabled button

- GIVEN a disabled button of any variant, in the light or the dark theme
- WHEN the pointer is on it, or presses it
- THEN the colours of its text, background and border are the same as without the pointer

#### Scenario: The pointer is on an enabled button

- GIVEN an enabled button with a filled background, in the light or the dark theme
- WHEN the pointer is on it
- THEN its colours change
