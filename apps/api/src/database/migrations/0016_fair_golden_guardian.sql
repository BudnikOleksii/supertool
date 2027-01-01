ALTER TABLE "recipe_ingredients" ADD COLUMN "dish_id" text;--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD COLUMN "measure" "dish_measure";--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD COLUMN "calories_per_measure" integer;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "yield_quantity" numeric(8, 2);--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "yield_unit" "recipe_quantity_unit";--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "calories" integer;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "dish_id" text;--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_dish_id_dishes_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_dish_id_dishes_id_fk" FOREIGN KEY ("dish_id") REFERENCES "public"."dishes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recipe_ingredients_dish_id_idx" ON "recipe_ingredients" USING btree ("dish_id");--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_dish_id_unique" UNIQUE("dish_id");--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_dish_values_complete" CHECK ((measure is null) = (calories_per_measure is null) and (dish_id is null or measure is not null));--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_unit_of_measure" CHECK (unit is null or measure is null or (unit = 'portions') = (measure = 'portion'));--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_yield_quantity_positive" CHECK (yield_quantity > 0);--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_yield_quantity_with_unit" CHECK ((yield_quantity is null) = (yield_unit is null));--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_calories_with_yield_and_dish" CHECK (calories is null or (yield_unit is not null and dish_id is not null));