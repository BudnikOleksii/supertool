CREATE TABLE "diary_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"dish_id" text,
	"name" text,
	"measure" "dish_measure",
	"calories_per_measure" integer,
	"quantity" numeric(7, 2),
	"calories" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "diary_entries_calories_not_negative" CHECK (calories >= 0),
	CONSTRAINT "diary_entries_quantity_positive" CHECK (quantity > 0),
	CONSTRAINT "diary_entries_dish_values_complete" CHECK ((measure is null and calories_per_measure is null and quantity is null and dish_id is null) or (measure is not null and calories_per_measure is not null and quantity is not null and name is not null))
);
--> statement-breakpoint
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_dish_id_dishes_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "diary_entries_user_id_date_idx" ON "diary_entries" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "diary_entries_dish_id_idx" ON "diary_entries" USING btree ("dish_id");