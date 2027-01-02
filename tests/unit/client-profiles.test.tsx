// T2. Authored operator, projects and run summaries. No database or provider.
import { load } from "cheerio";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ClientsPage from "@/app/clients/page";
import { createClientAction, linkProjectAction } from "@/app/clients/actions";

const harness = vi.hoisted(() => ({
  page: vi.fn(), action: vi.fn(), create: vi.fn(), link: vi.fn(), directory: vi.fn(), invalidate: vi.fn(),
}));
vi.mock("@/lib/server/security/operator-request", () => ({
  requireOperatorPage: harness.page, requireOperatorAction: harness.action,
}));
vi.mock("@/lib/server/services/client-service", () => ({
  createClientProfile: harness.create, assignClientProject: harness.link, getClientDirectory: harness.directory,
}));
vi.mock("@/components/app-shell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("next/cache", () => ({ revalidatePath: harness.invalidate }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`redirect ${url}`); },
  notFound: () => { throw new Error("not found"); },
}));

const actor = { sessionId: "test-session" };
const client = { id: "11111111-1111-4111-8111-111111111111", name: "Test studio", description: "Summer launch" };
const projectId = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.resetAllMocks();
  harness.page.mockResolvedValue(actor);
  harness.action.mockResolvedValue(actor);
});

afterEach(() => { vi.unstubAllEnvs(); });

it.each([undefined, "true", "v2"])("keeps the production directory closed before the v1 migration (%s)", async marker => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("CLIENT_PROFILES_SCHEMA", marker);
  await expect(ClientsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("not found");
  await expect(createClientAction(new FormData())).rejects.toThrow("not found");
  await expect(linkProjectAction(new FormData())).rejects.toThrow("not found");
  expect(harness.page).toHaveBeenCalledOnce();
  expect(harness.action).toHaveBeenCalledTimes(2);
  for (const call of [harness.create, harness.directory, harness.link, harness.invalidate]) expect(call).not.toHaveBeenCalled();
});

it("allows an authenticated production read after the schema is enabled", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("CLIENT_PROFILES_SCHEMA", "v1");
  harness.directory.mockResolvedValue({ clients: [], selected: null, projects: [], runs: [] });
  await ClientsPage({ searchParams: Promise.resolve({}) });
  expect(harness.directory).toHaveBeenCalledWith(actor, undefined);
});

it("checks the session before reading profiles or accepting either write", async () => {
  harness.page.mockRejectedValue(new Error("signed out"));
  harness.action.mockRejectedValue(new Error("signed out"));
  await expect(ClientsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("signed out");
  await expect(createClientAction(new FormData())).rejects.toThrow("signed out");
  await expect(linkProjectAction(new FormData())).rejects.toThrow("signed out");
  for (const call of [harness.create, harness.directory, harness.link]) expect(call).not.toHaveBeenCalled();
});

it("does not accept an operator or workspace from a profile form", async () => {
  const form = new FormData();
  form.set("name", client.name);
  form.set("workspaceId", "untrusted");
  harness.create.mockResolvedValue(client.id);
  await expect(createClientAction(form)).rejects.toThrow(`redirect /clients?client=${client.id}`);
  expect(harness.create).toHaveBeenCalledWith(actor, { name: client.name, description: "" });
  expect(harness.invalidate).toHaveBeenCalledWith("/clients");
});

it("reports an unavailable link without revealing another client", async () => {
  const form = new FormData();
  form.set("clientId", client.id);
  form.set("projectId", projectId);
  harness.link.mockResolvedValue(null);
  await expect(linkProjectAction(form)).rejects.toThrow("redirect /clients?error=assignment");
  expect(harness.link).toHaveBeenCalledWith(actor, { clientId: client.id, projectId });
  expect(harness.invalidate).not.toHaveBeenCalled();
});

it("does not fall back to another client for a missing profile", async () => {
  harness.directory.mockResolvedValue({ clients: [client], selected: null, projects: [], runs: [] });
  await expect(ClientsPage({ searchParams: Promise.resolve({ client: "missing" }) })).rejects.toThrow("not found");
});

it("shows retained history and offers only unassigned projects", async () => {
  harness.directory.mockResolvedValue({
    clients: [client], selected: client,
    projects: [{ id: projectId, name: "Launch A", clientId: client.id }, { id: "available", name: "Launch B", clientId: null }],
    runs: [{ id: "past", projectName: "Launch A", createdAt: new Date("2026-01-03T08:30:00Z"), score: "0.00", status: "completed" }],
  });
  const html = await ClientsPage({ searchParams: Promise.resolve({ client: client.id }) });
  const $ = load(renderToStaticMarkup(html));
  expect(harness.directory).toHaveBeenCalledWith(actor, client.id);
  expect($('select option:not([disabled])').map((_, el) => $(el).val()).get()).toEqual(["available"]);
  expect($('a[href="/runs/past"]').text()).toContain("Launch A");
  expect($("body").text()).toContain("0.00");
  expect($("body").text()).toContain("Summer launch");
});
