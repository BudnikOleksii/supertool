ALTER TABLE "recurring_transactions" ADD COLUMN "last_date" date;--> statement-breakpoint
ALTER TABLE "recurring_transactions" ADD COLUMN "is_paused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "recurring_transactions" AS "rule"
SET "last_date" = CASE
	WHEN "rule"."interval" IN ('day', 'week') THEN "rule"."start_date" + "schedule"."whole_step_count"
	WHEN ("rule"."start_date" + make_interval(months => "schedule"."whole_step_count"))::date > "rule"."end_date"
		THEN ("rule"."start_date" + make_interval(months => "schedule"."whole_step_count" - "schedule"."length"))::date
	ELSE ("rule"."start_date" + make_interval(months => "schedule"."whole_step_count"))::date
END
FROM (
	SELECT "id", "length", "passed_count" / "length" * "length" AS "whole_step_count"
	FROM (
		SELECT
			"id",
			"step" * CASE "interval" WHEN 'week' THEN 7 WHEN 'year' THEN 12 ELSE 1 END AS "length",
			CASE
				WHEN "interval" IN ('day', 'week') THEN "end_date" - "start_date"
				ELSE (
					(extract(year FROM "end_date") - extract(year FROM "start_date")) * 12
					+ extract(month FROM "end_date") - extract(month FROM "start_date")
				)::integer
			END AS "passed_count"
		FROM "recurring_transactions"
		WHERE "end_date" IS NOT NULL
	) AS "counted"
) AS "schedule"
WHERE "schedule"."id" = "rule"."id";--> statement-breakpoint
ALTER TABLE "recurring_transactions" ADD CONSTRAINT "recurring_transactions_last_date" CHECK ((end_date is null) = (last_date is null) and last_date between start_date and end_date);