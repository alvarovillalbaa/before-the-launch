import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DatabaseUnavailableEmpty } from "@/components/database-unavailable-empty";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { isDatabaseUnavailableError } from "@/lib/server/db/errors";
import { clientProfilesEnabled } from "@/lib/server/config/client-profiles";
import { requireOperatorPage } from "@/lib/server/security/operator-request";
import { getClientDirectory } from "@/lib/server/services/client-service";
import { createClientAction, linkProjectAction } from "./actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ client?: string | string[]; error?: string | string[] }> };

export default async function ClientsPage({ searchParams }: Props) {
  const actor = await requireOperatorPage();
  if (!clientProfilesEnabled()) notFound();
  const { client, error } = await searchParams;
  if (Array.isArray(client)) notFound();
  let directory;
  try {
    directory = await getClientDirectory(actor, client);
  } catch (reason) {
    if (!isDatabaseUnavailableError(reason)) throw reason;
    return <AppShell><DatabaseUnavailableEmpty /></AppShell>;
  }
  const { clients, selected, projects, runs } = directory;
  if (client !== undefined && !selected) notFound();
  const available = projects.filter(project => !project.clientId);
  const linked = projects.filter(project => project.clientId === selected?.id);
  return (
    <AppShell>
      <h1 className="text-3xl font-semibold">Clients</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Group launch projects and review their past runs. Profiles stay in this operator workspace.
      </p>
      {error === "profile" && <p role="alert" className="mt-4 text-destructive">Use a unique client name and check the field lengths.</p>}
      {error === "assignment" && <p role="alert" className="mt-4 text-destructive">The project or client is unavailable. Check existing assignments.</p>}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[19rem_1fr]">
        <div className="grid min-w-0 gap-4">
          {clients.length > 0 && (
            <nav aria-label="Client profiles" className="grid gap-1">
              {clients.map(item => (
                <Link key={item.id} href={`/clients?client=${item.id}`}
                  aria-current={item.id === selected?.id ? "page" : undefined}
                  className="rounded-lg px-3 py-3 text-sm break-words hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium">
                  {item.name}
                </Link>
              ))}
            </nav>
          )}
          <Card>
            <CardHeader><CardTitle>New client</CardTitle></CardHeader>
            <CardContent>
              <form action={createClientAction} className="grid gap-3">
                <label htmlFor="client-name">Client name</label>
                <Input name="name" id="client-name" required maxLength={160} />
                <label htmlFor="client-description">Description (optional)</label>
                <Textarea name="description" id="client-description" maxLength={500} />
                <Button type="submit">Create profile</Button>
              </form>
            </CardContent>
          </Card>
        </div>
        {selected ? (
          <section aria-label="Client details" className="grid min-w-0 gap-5">
            <h2 className="text-xl font-semibold break-words">{selected.name}</h2>
            {selected.description && <p className="whitespace-pre-wrap break-words">{selected.description}</p>}
            <Card>
              <CardHeader><CardTitle>Projects</CardTitle></CardHeader>
              <CardContent className="grid gap-4">
                {linked.length ? (
                  <ul className="grid gap-2">
                    {linked.map(project => (
                      <li key={project.id}><Link className="break-words underline" href={`/projects/${project.id}`}>{project.name}</Link></li>
                    ))}
                  </ul>
                ) : <p>No projects linked yet.</p>}
                {available.length ? (
                  <form action={linkProjectAction} className="grid gap-3">
                    <input type="hidden" name="clientId" value={selected.id} />
                    <label htmlFor="project-choice">Link an unassigned project to {selected.name}</label>
                    <NativeSelect className="w-full min-w-0" name="projectId" id="project-choice" required defaultValue="">
                      <NativeSelectOption value="" disabled>Choose a project</NativeSelectOption>
                      {available.map(project => (
                        <NativeSelectOption key={project.id} value={project.id}>{project.name} · {project.id.slice(0, 8)}</NativeSelectOption>
                      ))}
                    </NativeSelect>
                    <p className="text-muted-foreground">This includes all past and future runs. Each project can belong to one client. You cannot undo the link here.</p>
                    <Button type="submit" className="w-fit">Link project</Button>
                  </form>
                ) : <Link className="underline" href="/projects/new">Create a new project</Link>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Run history</CardTitle></CardHeader>
              <CardContent>
                {runs.length ? (
                  <ul className="divide-y">
                    {runs.map(run => (
                      <li key={run.id} className="py-3">
                        <Link className="break-words underline" href={`/runs/${run.id}`}>
                          {run.projectName} · <time dateTime={run.createdAt.toISOString()}>{run.createdAt.toUTCString()}</time>
                        </Link>
                        <p className="mt-1 text-muted-foreground">{run.status} · {run.score ?? "No score yet"}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p>No recorded runs for this client.</p>}
              </CardContent>
            </Card>
          </section>
        ) : <p>Create a client profile to link projects and see their runs.</p>}
      </div>
    </AppShell>
  );
}
