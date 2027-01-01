CREATE TABLE "assistant_audit" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "assistant_audit_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"business_id" uuid,
	"identity_id" text,
	"action" text NOT NULL,
	"outcome" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assistant_grants" (
	"id" uuid PRIMARY KEY,
	"business_id" uuid NOT NULL,
	"identity_id" text NOT NULL,
	"origin" text NOT NULL,
	"client_id" uuid NOT NULL,
	"redirect_uri" text NOT NULL,
	"challenge" text NOT NULL,
	"code_hash" text UNIQUE,
	"access_hash" text UNIQUE,
	"refresh_hash" text UNIQUE,
	"expires_at" timestamp with time zone NOT NULL,
	"access_expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "assistant_oauth_clients" (
	"id" uuid PRIMARY KEY,
	"origin" text NOT NULL,
	"redirects" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assistant_oauth_requests" (
	"id" uuid PRIMARY KEY,
	"origin" text NOT NULL,
	"client_id" uuid NOT NULL,
	"redirect_uri" text NOT NULL,
	"challenge" text NOT NULL,
	"state" text,
	"browser_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assistant_previews" (
	"id" uuid PRIMARY KEY,
	"business_id" uuid NOT NULL,
	"identity_id" text NOT NULL,
	"grant_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "assistant_audit_rate" ON "assistant_audit" ("business_id","identity_id","created_at");--> statement-breakpoint
CREATE INDEX "assistant_grants_member" ON "assistant_grants" ("business_id","identity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_grants_preview_scope" ON "assistant_grants" ("id","business_id","identity_id");--> statement-breakpoint
CREATE INDEX "assistant_previews_member" ON "assistant_previews" ("business_id","identity_id");--> statement-breakpoint
ALTER TABLE "assistant_audit" ADD CONSTRAINT "assistant_audit_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "assistant_grants" ADD CONSTRAINT "assistant_grants_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "assistant_grants" ADD CONSTRAINT "assistant_grants_client_id_assistant_oauth_clients_id_fkey" FOREIGN KEY ("client_id") REFERENCES "assistant_oauth_clients"("id");--> statement-breakpoint
ALTER TABLE "assistant_oauth_requests" ADD CONSTRAINT "assistant_oauth_requests_4ZuvfuflVkUf_fkey" FOREIGN KEY ("client_id") REFERENCES "assistant_oauth_clients"("id");--> statement-breakpoint
ALTER TABLE "assistant_previews" ADD CONSTRAINT "assistant_previews_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "assistant_previews" ADD CONSTRAINT "assistant_preview_grant_scope_fkey" FOREIGN KEY ("grant_id","business_id","identity_id") REFERENCES "assistant_grants"("id","business_id","identity_id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE assistant_grants ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE assistant_grants FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY assistant_grants_member_scope ON assistant_grants USING (
  business_id::text = current_setting('app.business_id',true)
  AND identity_id = current_setting('app.identity_id',true)
);
--> statement-breakpoint
CREATE POLICY assistant_grants_credential_lookup ON assistant_grants FOR SELECT USING (
  nullif(current_setting('app.assistant_credential',true),'') IN (code_hash,access_hash,refresh_hash)
);
--> statement-breakpoint
ALTER TABLE assistant_previews ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE assistant_previews FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY assistant_previews_member_scope ON assistant_previews USING (
  business_id::text = current_setting('app.business_id',true)
  AND identity_id = current_setting('app.identity_id',true)
);
--> statement-breakpoint
ALTER TABLE assistant_audit ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE assistant_audit FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY assistant_audit_member_read ON assistant_audit FOR SELECT USING (
  business_id::text = current_setting('app.business_id',true)
  AND identity_id = current_setting('app.identity_id',true)
);
--> statement-breakpoint
CREATE POLICY assistant_audit_insert ON assistant_audit FOR INSERT WITH CHECK (
  (business_id IS NULL AND identity_id IS NULL)
  OR (business_id::text = current_setting('app.business_id',true)
      AND identity_id = current_setting('app.identity_id',true))
);
