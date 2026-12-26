## ADDED Requirements

### Requirement: One font family draws the text of every language

Every page SHALL draw its English and its Ukrainian text with the same font family, Montserrat. This includes the Ukrainian letters і, ї, є and ґ and the sign ₴, in the text of a page and in what the user types. The font files SHALL come from the app itself: a page SHALL NOT request a font from another host.

#### Scenario: The same page in both languages

- GIVEN a visitor on the landing page in English
- WHEN the visitor opens the landing page in Ukrainian
- THEN the text of both pages is drawn with Montserrat
- AND no letter of either page is drawn with a font of the device

#### Scenario: Letters that only Ukrainian has

- GIVEN a visitor on the sign-up page in Ukrainian
- WHEN the visitor types a name with the characters і, ї, є, ґ and ₴
- THEN every character in the field is drawn with Montserrat

#### Scenario: The font files come from the app

- GIVEN a browser that has no stored files of the app
- WHEN a page opens in English or in Ukrainian
- THEN the browser requests at least one font file
- AND every font file is requested from the address of the app
