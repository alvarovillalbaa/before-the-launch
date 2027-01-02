# Client profiles and launch history

The 21 December 2026 product decision keeps authenticated hosting, durable
customer profiles and historical runs alongside the local demo. This change
builds on [the single-operator access and private storage draft](https://github.com/alvarovillalbaa/before-the-launch/pull/1).
The current operator manages all profiles in the default workspace. Customer
accounts, invitations and tenant isolation remain outstanding.

## What changes

- [Clients](../app/clients/page.tsx) lists profiles, unassigned projects,
  linked projects and dated run summaries. A profile stores a name and optional
  description. Keep credentials and sensitive personal data out of both fields.
- [Server actions](../app/clients/actions.ts) require a valid operator session
  and a same-origin write. The [service](../lib/server/services/client-service.ts)
  checks the operator identity again and resolves the workspace on the server.
  It never accepts a workspace or identity from a form.
- The [schema](../lib/server/db/schema.ts) enforces an exact unique name per
  workspace. Composite foreign keys require the project and client to share
  the link's workspace. One project can have at most one client. The assignment
  uses a single conditional insert. A repeated or conflicting submission cannot
  replace an earlier link.
- Existing projects remain unassigned until selected. A link includes all
  retained runs for that project, including runs made before assignment.
  Run details stay on their original pages. No snapshots, files or traces
  are copied or rewritten. Deleting a run through existing functionality also
  removes it from this history. This view does not implement audit retention.
- No reassignment or profile deletion UI is provided. Review the project before
  linking. Descriptions stay in this directory and are not added to AI prompts.

## Database rollout

On Vercel production, leave `CLIENT_PROFILES_SCHEMA` unset for the first
deployment. The operator workspace stays usable while the Clients link is
hidden. The page and both server actions check operator access and return
404 before touching client data. Local and preview instances use the new
schema immediately. Give them separate, disposable databases.

1. Review the [additive SQL proposal](proposals/client-profiles.sql) against
   a disposable copy of the exact PR #1 database. It assumes the public schema
   with the existing projects and workspace tables. Confirm access grants and
   any API exposure before creating tables. The composite unique constraint
   can take a lock on the projects table. Plan for that on a populated host.
2. On an existing schema, ensure the composite unique key on product projects
   precedes the referencing foreign key. The generated Drizzle diff in this
   checkout ordered them the other way round. The proposal corrects the order
   and wraps the change in a transaction. Do not apply it a second time to a
   database already initialized with the new schema.
3. Check two clients and existing projects on an isolated database. Verify
   duplicate rejection, retention across reloads, project history before
   and after linking, and direct rejection of cross-workspace links.
   Check the empty state, signed-out access, a stale submission and mobile
   navigation. Re-run the production build and the operator access suite.
4. Back up the target, verify a restore and check migration permissions.
   Apply the reviewed SQL once, then verify both tables, constraints and
   an operator read before enabling the route.
5. Set the server variable `CLIENT_PROFILES_SCHEMA=v1` for that Vercel
   production database and redeploy. Verify the directory and prior history.
   The marker records the operator's confirmation and cannot inspect the
   database. Remove it and redeploy to disable client access. Retain the
   additive tables and associations until any new records are reconciled.

## Before separate accounts

Use verified account sessions and explicit workspace memberships. Replace the
fixed workspace lookup and scope every list, ID lookup, export, original-file
read, source mutation, simulation and background execution by membership.
Cover direct cross-account access and revoked sessions with two independent
accounts. Review the retention and deletion policy. A client ID in a URL
cannot authorize access. Keep the existing single-operator host private
until those checks pass.

See [deployment](deployment.md) and [original storage](source-storage.md)
for managed Postgres, private Blob configuration and the unresolved production
operator-key setup. This change provisions no host, account or credential.
