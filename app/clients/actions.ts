"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { clientProfilesEnabled } from "@/lib/server/config/client-profiles";
import { requireOperatorAction } from "@/lib/server/security/operator-request";
import { assignClientProject, createClientProfile } from "@/lib/server/services/client-service";

export async function createClientAction(form: FormData) {
  const actor = await requireOperatorAction();
  if (!clientProfilesEnabled()) notFound();
  const id = await createClientProfile(actor, {
    name: form.get("name"), description: form.get("description") ?? "",
  });
  if (!id) redirect("/clients?error=profile");
  revalidatePath("/clients");
  redirect(`/clients?client=${id}`);
}

export async function linkProjectAction(form: FormData) {
  const actor = await requireOperatorAction();
  if (!clientProfilesEnabled()) notFound();
  const id = await assignClientProject(actor, {
    clientId: form.get("clientId"), projectId: form.get("projectId"),
  });
  if (!id) redirect("/clients?error=assignment");
  revalidatePath("/clients");
  redirect(`/clients?client=${id}`);
}
