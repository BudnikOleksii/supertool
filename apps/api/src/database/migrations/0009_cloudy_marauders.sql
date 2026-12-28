CREATE TYPE "public"."recurrence_interval" AS ENUM('day', 'week', 'month', 'year');--> statement-breakpoint
CREATE TABLE "recurring_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"category_id" text NOT NULL,
	"type" "transaction_type" NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"currency" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"start_date" date NOT NULL,
	"interval" "recurrence_interval" NOT NULL,
	"step" integer NOT NULL,
	"end_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recurring_transactions_amount_positive" CHECK (amount > 0),
	CONSTRAINT "recurring_transactions_step_range" CHECK (step between 1 and 99),
	CONSTRAINT "recurring_transactions_date_range" CHECK (end_date >= start_date)
);
--> statement-breakpoint
ALTER TABLE "recurring_transactions" ADD CONSTRAINT "recurring_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_transactions" ADD CONSTRAINT "recurring_transactions_user_id_category_id_transaction_categories_user_id_id_fk" FOREIGN KEY ("user_id","category_id") REFERENCES "public"."transaction_categories"("user_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recurring_transactions_user_id_category_id_idx" ON "recurring_transactions" USING btree ("user_id","category_id");