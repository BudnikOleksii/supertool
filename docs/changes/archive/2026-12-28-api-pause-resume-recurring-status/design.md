# Design

"Rule" is a recurring transaction, "job" is the background work that creates its transactions, "settle" is to create the due transactions of a rule.

## 1. The pause is a flag, the skipped dates use the column that exists

`is_paused` says that the rule is paused. While it is set, `findDueDateListOfRule` gives no date and `findNextDate` gives `null`. Everything that creates transactions goes through the first one, so the job, a start of the API, a change and a delete skip a paused rule without code of their own. The flag belongs to the row that is read under the lock: a job that found the rule active and then waited for the pause creates nothing.

A resume closes the dates of the pause the way a change does: `last_created_date` becomes the later of its value and yesterday. Today stays open unless it was created before.

Rejected: `paused_at`. No behaviour needs the moment of the pause.

## 2. `last_date` makes the status readable in SQL

A rule is finished when its last date is behind it. The end date does not say this: a monthly rule from 28 December to 10 February ends with 28 January. The last date needs the rhythm, which only `find-next-recurring-date.ts` knows, but it does **not** depend on today. So it is stored: `last_date` is the last date of the rule on or before `end_date`, and `null` without an end date. `findLastRecurringDate` calculates it, and the repository writes it whenever it writes the schedule (`create`, `update`).

A check guards against a writer that forgets it: `(end_date is null) = (last_date is null)`, and `last_date` between `start_date` and `end_date`.

The migration fills the column for the rules that exist, once, in SQL, for rows with an end date:

- `day` and `week`: with the length L in days, `start_date + floor((end_date - start_date) / L) * L`;
- `month` and `year`: with the length L in months and M the number of calendar months from the start to the end, k = `floor(M / L) * L`; the date is `start_date` plus k months, or plus k - L months when that is after `end_date`. Postgres takes the last day of a shorter month, as `addCalendarMonths` does. Always add to `start_date`, never to an earlier result, or the day 31 is lost.

Test 1.3 compares the two.

Rejected: a filter in the service. It would give right pages today, because the service already sorts and cuts the whole list, but the story asks for a filter in the database. Rejected: a stored status, which gets out of date on a paused rule without any write. Rejected: a generated column, which keeps a second copy of the rhythm in SQL for good.

## 3. One home for the status

One SQL expression in the repository, with `today` (the day of `now` in `APP_TIME_ZONE`) as a parameter:

1. `finished` when `last_date <= last_created_date`, or when `is_paused` and `last_date < today`;
2. otherwise `paused` when `is_paused`;
3. otherwise `active`.

The columns can be `null`; a comparison with `null` is not true, so a rule without an end is never finished. An active rule whose last date has passed but is not created stays `active`: that date waits for the job. For a paused rule nothing waits, so the day alone is enough. An active rule with `last_created_date` = `null` cannot be finished: a new rule has a date left, and it creates that of today at once.

The same expression is selected for every answer, selected under the lock, and used in the filter. TypeScript never calculates a status, so the answer and the filter cannot differ. The sort by the next date and the cut of the page stay in the service, over the filtered rules.

## 4. The database transactions

One `now` for the whole request. Both start with the lock of the rule by its id and the user. No row is a 404; the status `finished` is a 409; neither writes anything.

Pause: a paused rule is answered as it is. An active one is settled. When its last date is created now, the rule is finished and `is_paused` stays `false`; otherwise `is_paused` and `updated_at` are set.

Resume: an active rule is answered as it is; its due dates stay the work of the job. A paused one gets `is_paused` = `false`, `last_created_date` as in §1 and `updated_at`, and is then settled, where only today can be due. When today is its last date, the answer is a finished rule.

An error rolls everything back and answers 500. The cached dashboard numbers of the user are dropped after the database transaction when a transaction was created.

The answer is read again after the last write, inside the database transaction. This also holds for `createRule` and `changeRule`: they patch `lastCreatedDate` into a row that was read earlier, and its status could then be old (a rule whose only date is today is finished once it is stored).

A pause that finishes the rule does not leave a pause behind: the rule was never `paused`, so a later change that gives it new dates makes it `active` (behaviour 7).
