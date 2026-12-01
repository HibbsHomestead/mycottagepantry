CREATE TABLE "booth_drafts" (
	"id" text NOT NULL,
	"business_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_by" text DEFAULT 'owner' NOT NULL,
	"updated_by" text DEFAULT 'owner' NOT NULL,
	"actor" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booth_event_links" (
	"id" text NOT NULL,
	"business_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_by" text DEFAULT 'owner' NOT NULL,
	"updated_by" text DEFAULT 'owner' NOT NULL,
	"plan_id" text NOT NULL,
	"event_id" text NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "booth_event_link_role" CHECK ("role" IN ('primary','alternate'))
);
--> statement-breakpoint
CREATE TABLE "booth_items" (
	"id" text NOT NULL,
	"business_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_by" text DEFAULT 'owner' NOT NULL,
	"updated_by" text DEFAULT 'owner' NOT NULL,
	"plan_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booth_library" (
	"id" text NOT NULL,
	"business_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_by" text DEFAULT 'owner' NOT NULL,
	"updated_by" text DEFAULT 'owner' NOT NULL,
	"actor" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booth_plans" (
	"id" text NOT NULL,
	"business_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_by" text DEFAULT 'owner' NOT NULL,
	"updated_by" text DEFAULT 'owner' NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "booth_drafts_owner_id" ON "booth_drafts" ("business_id","actor","id");--> statement-breakpoint
CREATE UNIQUE INDEX "booth_event_links_pair" ON "booth_event_links" ("business_id","event_id","plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "booth_event_primary" ON "booth_event_links" ("business_id","event_id") WHERE "role" = 'primary';--> statement-breakpoint
CREATE INDEX "booth_event_links_plan" ON "booth_event_links" ("business_id","plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "booth_items_org_plan_id" ON "booth_items" ("business_id","plan_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "booth_library_owner_id" ON "booth_library" ("business_id","actor","id");--> statement-breakpoint
CREATE UNIQUE INDEX "booth_plans_org_id" ON "booth_plans" ("business_id","id");--> statement-breakpoint
ALTER TABLE "booth_drafts" ADD CONSTRAINT "booth_drafts_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booth_event_links" ADD CONSTRAINT "booth_event_links_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booth_event_links" ADD CONSTRAINT "booth_event_links_KdSplULMKxB9_fkey" FOREIGN KEY ("business_id","plan_id") REFERENCES "booth_plans"("business_id","id");--> statement-breakpoint
ALTER TABLE "booth_event_links" ADD CONSTRAINT "booth_event_links_dkwmTmhDlgCu_fkey" FOREIGN KEY ("business_id","event_id") REFERENCES "events"("business_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booth_items" ADD CONSTRAINT "booth_items_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booth_items" ADD CONSTRAINT "booth_items_business_id_plan_id_booth_plans_business_id_id_fkey" FOREIGN KEY ("business_id","plan_id") REFERENCES "booth_plans"("business_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booth_library" ADD CONSTRAINT "booth_library_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booth_plans" ADD CONSTRAINT "booth_plans_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
--> statement-breakpoint
DO $$
DECLARE
  relation text;
  predicate text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['booth_plans', 'booth_items', 'booth_event_links', 'booth_drafts', 'booth_library'] LOOP
    predicate := 'business_id = NULLIF(current_setting(''app.business_id'', true), '''')::uuid';
    IF relation IN ('booth_drafts', 'booth_library') THEN
      predicate := predicate || ' AND actor = NULLIF(current_setting(''app.identity_id'', true), '''')';
    END IF;
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('CREATE POLICY booth_scope ON %I USING (%s) WITH CHECK (%s)', relation, predicate, predicate);
  END LOOP;
END $$;
