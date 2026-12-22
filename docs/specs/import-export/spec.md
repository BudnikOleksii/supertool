# Import and export

## Purpose

Importing transactions from a CSV or JSON file and exporting them to one. This file holds the requirements added by stories so far; the baseline requirements of the area are added by the ARCH-08 slice migrations.

## Requirements

### Requirement: Text fields of the CSV export cannot start a spreadsheet formula

In the CSV export, the system SHALL prefix the value of every column except `Amount` with a single quote (`'`) when its first non-whitespace character is `=`, `+`, `-` or `@`, or when its first character is a tab or a carriage return. The system SHALL keep the original value, including its leading whitespace, after the prefix, and SHALL add no prefix to any other value. CSV quoting applies to the prefixed value.

#### Scenario: A formula after leading whitespace is guarded

- GIVEN a transaction whose note is ` =1+1`, with one leading space
- WHEN the user exports the transactions as CSV
- THEN the `Note` field of the record is `' =1+1`

#### Scenario: Every trigger is recognised after any leading whitespace

- GIVEN values that start with whitespace (spaces, a no-break space or a line break) followed by `=`, `+`, `-` or `@`
- WHEN they are written as text fields of the CSV export
- THEN each is prefixed with `'` and its whitespace is unchanged

#### Scenario: A guarded field is still quoted

- GIVEN a transaction whose note is `  @SUM(A1,A2)`, with two leading spaces
- WHEN the user exports the transactions as CSV
- THEN the `Note` field of the record is `"'  @SUM(A1,A2)"`

#### Scenario: A field that starts with a trigger is guarded

- GIVEN values whose first character is `=`, `+`, `-`, `@`, a tab or a carriage return
- WHEN they are written as text fields of the CSV export
- THEN each is prefixed with `'`

#### Scenario: A field without a leading trigger is unchanged

- GIVEN the values `  Lunch`, `a = b`, a single space and an empty string
- WHEN they are written as text fields of the CSV export
- THEN each is written exactly as it is, without a prefix

### Requirement: The Amount column of the CSV export is never guarded

The system SHALL write the `Amount` value of a CSV record exactly as the export row holds it, without the formula prefix, and SHALL quote it only when it contains a comma, a double quote or a line break.

#### Scenario: An amount that starts with a trigger character is not prefixed

- GIVEN an export row whose `Amount` is `-5.00`
- WHEN the row is written as CSV
- THEN the `Amount` field of the record is `-5.00`

#### Scenario: An amount that needs quoting is quoted and not prefixed

- GIVEN an export row whose `Amount` is `-1,234.56`
- WHEN the row is written as CSV
- THEN the `Amount` field of the record is `"-1,234.56"`
