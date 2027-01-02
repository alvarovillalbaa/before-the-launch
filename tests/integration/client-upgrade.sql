-- Disposable operator schema, before adding client tables.
DO $$
BEGIN
  IF current_database() <> 'before_launch_execution_ci' OR current_user <> 'execution_ci' THEN
    RAISE EXCEPTION 'Requires the isolated client upgrade database';
  END IF;
END $$;
INSERT INTO workspaces (name, slug) VALUES ('Test studio', 'local'), ('Other studio', 'other');
INSERT INTO product_projects (workspace_id, name) SELECT id, 'Archive ' || slug FROM workspaces;
INSERT INTO simulation_runs (project_id, status, target_market, global_score, brief_snapshot, source_snapshot, persona_snapshot)
  SELECT id, 'completed', 'Fixture', 73.25, '{}', '[]', '[]' FROM product_projects WHERE name = 'Archive local';

\ir ../../docs/proposals/client-profiles.sql

-- Each composite FK must reject a link across workspaces by itself.
DO $$
DECLARE
  other_ws uuid := (SELECT id FROM workspaces WHERE slug = 'other');
  local_ws uuid := (SELECT id FROM workspaces WHERE slug = 'local');
  project uuid := (SELECT id FROM product_projects WHERE name = 'Archive local');
  client uuid;
BEGIN
  INSERT INTO client_profiles (workspace_id, name) VALUES (other_ws, 'Foreign client') RETURNING id INTO client;
  BEGIN
    INSERT INTO client_projects (workspace_id, project_id, client_id) VALUES (local_ws, project, client);
    RAISE EXCEPTION 'Foreign client accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO client_projects (workspace_id, project_id, client_id) VALUES (other_ws, project, client);
    RAISE EXCEPTION 'Foreign project accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
