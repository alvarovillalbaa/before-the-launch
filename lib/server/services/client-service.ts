import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/server/db/client";
import { clientProfiles, clientProjects, productProjects, simulationRuns, workspaces } from "@/lib/server/db/schema";
import { assertOperatorIdentity, type OperatorIdentity } from "@/lib/server/security/operator-auth";
import { getOrCreateDefaultWorkspace } from "./project-service";

const profile = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500),
});
const assignment = z.object({ clientId: z.uuid(), projectId: z.uuid() });

export async function createClientProfile(actor: OperatorIdentity, input: unknown) {
  assertOperatorIdentity(actor);
  const fields = profile.safeParse(input);
  if (!fields.success) return null;
  const workspace = await getOrCreateDefaultWorkspace();
  const [created] = await getDb().insert(clientProfiles)
    .values({ ...fields.data, workspaceId: workspace.id })
    .onConflictDoNothing({ target: [clientProfiles.workspaceId, clientProfiles.name] })
    .returning({ id: clientProfiles.id });
  return created?.id ?? null;
}

export async function assignClientProject(actor: OperatorIdentity, input: unknown) {
  assertOperatorIdentity(actor);
  const fields = assignment.safeParse(input);
  if (!fields.success) return null;
  const { projectId, clientId } = fields.data;
  const db = getDb();
  // One statement checks both owners and claims an unassigned project.
  const allowed = db.select({
    projectId: productProjects.id, workspaceId: workspaces.id, clientId: clientProfiles.id,
    linkedAt: sql<Date>`now()`.as("linked_at"),
  }).from(workspaces)
    .innerJoin(productProjects, eq(productProjects.workspaceId, workspaces.id))
    .innerJoin(clientProfiles, eq(clientProfiles.workspaceId, workspaces.id))
    .where(and(eq(workspaces.slug, "local"), eq(productProjects.id, projectId), eq(clientProfiles.id, clientId)));
  const [linked] = await db.insert(clientProjects).select(allowed)
    .onConflictDoNothing({ target: clientProjects.projectId })
    .returning({ id: clientProjects.clientId });
  return linked?.id ?? null;
}

export async function getClientDirectory(actor: OperatorIdentity, requested?: string) {
  assertOperatorIdentity(actor);
  const db = getDb();
  const clients = await db.select({
    id: clientProfiles.id, name: clientProfiles.name, description: clientProfiles.description,
    workspaceId: clientProfiles.workspaceId,
  }).from(clientProfiles).innerJoin(workspaces, eq(clientProfiles.workspaceId, workspaces.id))
    .where(eq(workspaces.slug, "local")).orderBy(clientProfiles.name);
  const selected = requested === undefined ? clients[0] : clients.find(item => item.id === requested);
  if (!selected) return { clients, selected: null, projects: [], runs: [] };
  const scope = and(eq(clientProjects.workspaceId, selected.workspaceId), eq(clientProjects.clientId, selected.id));
  const projects = await db.select({
    id: productProjects.id, name: productProjects.name, clientId: clientProjects.clientId,
  }).from(productProjects)
    .leftJoin(clientProjects, eq(productProjects.id, clientProjects.projectId))
    .where(and(eq(productProjects.workspaceId, selected.workspaceId), or(isNull(clientProjects.projectId), scope)))
    .orderBy(productProjects.name, productProjects.id);
  // Expose only navigational metadata. Leave snapshots and execution controls on the server.
  const runs = await db.select({
    id: simulationRuns.id, projectName: productProjects.name, createdAt: simulationRuns.createdAt,
    status: simulationRuns.status, score: simulationRuns.globalScore,
  }).from(clientProjects)
    .innerJoin(productProjects, eq(productProjects.id, clientProjects.projectId))
    .innerJoin(simulationRuns, eq(simulationRuns.projectId, clientProjects.projectId))
    .where(and(scope, eq(productProjects.workspaceId, selected.workspaceId)))
    .orderBy(desc(simulationRuns.createdAt), desc(simulationRuns.id));
  return { clients, selected, projects, runs };
}
