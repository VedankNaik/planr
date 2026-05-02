ALTER TABLE "cycles" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "cycles" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN "start_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN "target_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;