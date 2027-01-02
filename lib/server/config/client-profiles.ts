// Set the production marker only after the ordered client migration has
// completed. Local demo and preview databases use the branch schema.
export function clientProfilesEnabled() {
  return process.env.VERCEL_ENV !== "production" || process.env.CLIENT_PROFILES_SCHEMA === "v1";
}
