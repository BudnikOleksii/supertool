CREATE TYPE "public"."dish_measure" AS ENUM('portion', 'hundredGrams');--> statement-breakpoint
CREATE TABLE "dishes" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"measure" "dish_measure" NOT NULL,
	"calories" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dishes_calories_range" CHECK (calories between 0 and 10000)
);
--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dishes_user_id_idx" ON "dishes" USING btree ("user_id");