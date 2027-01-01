ALTER TABLE "transaction_categories" ADD COLUMN "monthly_limit_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "transaction_categories" ADD COLUMN "monthly_limit_currency" text;--> statement-breakpoint
ALTER TABLE "transaction_categories" ADD CONSTRAINT "transaction_categories_monthly_limit_positive" CHECK (monthly_limit_amount > 0);--> statement-breakpoint
ALTER TABLE "transaction_categories" ADD CONSTRAINT "transaction_categories_monthly_limit_with_currency" CHECK ((monthly_limit_amount is null) = (monthly_limit_currency is null));--> statement-breakpoint
ALTER TABLE "transaction_categories" ADD CONSTRAINT "transaction_categories_monthly_limit_main_expense" CHECK (monthly_limit_amount is null or (type = 'expense' and parent_id is null));