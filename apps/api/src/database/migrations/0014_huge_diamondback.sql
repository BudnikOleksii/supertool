CREATE TABLE "daily_calorie_limits" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"start_date" date NOT NULL,
	"calories" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_calorie_limits_user_id_start_date_unique" UNIQUE("user_id","start_date"),
	CONSTRAINT "daily_calorie_limits_calories_positive" CHECK (calories > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_calorie_limits" ADD CONSTRAINT "daily_calorie_limits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;