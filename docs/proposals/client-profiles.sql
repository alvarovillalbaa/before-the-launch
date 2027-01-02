-- Review on an isolated copy of the operator schema before use.
-- The composite project key must exist before its referencing foreign key.
BEGIN;
SET LOCAL search_path TO public;

ALTER TABLE "product_projects" ADD CONSTRAINT "product_projects_workspace_id_unique" UNIQUE("workspace_id","id");

CREATE TABLE "client_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" varchar(160) NOT NULL,
	"description" varchar(500) DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_profiles_workspace_id_unique" UNIQUE("workspace_id","id")
);

CREATE TABLE "client_projects" (
	"project_id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "client_profiles" ADD CONSTRAINT "client_profiles_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "client_projects" ADD CONSTRAINT "client_projects_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."product_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "client_projects" ADD CONSTRAINT "client_projects_client_fk" FOREIGN KEY ("workspace_id","client_id") REFERENCES "public"."client_profiles"("workspace_id","id") ON DELETE cascade ON UPDATE no action;

CREATE UNIQUE INDEX "client_profiles_workspace_name_idx" ON "client_profiles" USING btree ("workspace_id","name");

CREATE INDEX "client_projects_client_idx" ON "client_projects" USING btree ("workspace_id","client_id");

COMMIT;
