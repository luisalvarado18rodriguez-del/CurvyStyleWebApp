CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"actor_id" integer,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"data" jsonb,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_stock_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"variant_id" integer NOT NULL,
	"reported_by" integer NOT NULL,
	"system_stock" integer NOT NULL,
	"counted_stock" integer NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewed_by" integer,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_stock_reports_status_check" CHECK ("inventory_stock_reports"."status" IN ('pending', 'approved', 'rejected')),
	CONSTRAINT "inventory_stock_reports_counted_check" CHECK ("inventory_stock_reports"."counted_stock" >= 0)
);
--> statement-breakpoint
ALTER TABLE "inventory_product_variants" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "sales_orders" ADD COLUMN "cash_session_id" integer;--> statement-breakpoint
ALTER TABLE "sales_payment_methods" ADD COLUMN "kind" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_core_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."core_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_reports" ADD CONSTRAINT "inventory_stock_reports_variant_id_inventory_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."inventory_product_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_reports" ADD CONSTRAINT "inventory_stock_reports_reported_by_core_users_id_fk" FOREIGN KEY ("reported_by") REFERENCES "public"."core_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_stock_reports" ADD CONSTRAINT "inventory_stock_reports_reviewed_by_core_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."core_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_audit_created" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_audit_action" ON "audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "idx_stock_reports_status" ON "inventory_stock_reports" USING btree ("status");--> statement-breakpoint
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_cash_session_id_finance_cash_sessions_id_fk" FOREIGN KEY ("cash_session_id") REFERENCES "public"."finance_cash_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- At most one open cash session per user. Older duplicates, if any, are closed.
UPDATE "finance_cash_sessions" AS s SET "status" = 'closed', "closed_at" = now(), "notes" = 'Cerrada por la migración 0002: había otra caja abierta del mismo usuario' WHERE s."status" = 'open' AND EXISTS (SELECT 1 FROM "finance_cash_sessions" AS n WHERE n."user_id" = s."user_id" AND n."status" = 'open' AND n."id" > s."id");--> statement-breakpoint
CREATE UNIQUE INDEX "finance_cash_sessions_one_open" ON "finance_cash_sessions" USING btree ("user_id") WHERE status = 'open';--> statement-breakpoint
CREATE INDEX "idx_orders_cash_session" ON "sales_orders" USING btree ("cash_session_id");--> statement-breakpoint
-- NOT VALID: enforced for every new write without failing on rows that went
-- negative before this fix; those rows still accept stock increases.
ALTER TABLE "inventory_product_variants" ADD CONSTRAINT "inventory_variants_stock_check" CHECK ("inventory_product_variants"."stock" >= 0) NOT VALID;--> statement-breakpoint
ALTER TABLE "sales_payment_methods" ADD CONSTRAINT "sales_payment_methods_kind_check" CHECK ("sales_payment_methods"."kind" IN ('cash', 'yape', 'card', 'other'));--> statement-breakpoint
UPDATE "sales_payment_methods" SET "kind" = 'cash' WHERE "name" = 'Efectivo';--> statement-breakpoint
UPDATE "sales_payment_methods" SET "kind" = 'yape' WHERE "name" = 'Yape/Plin';--> statement-breakpoint
UPDATE "sales_payment_methods" SET "kind" = 'card' WHERE "name" = 'POS Niubiz';
