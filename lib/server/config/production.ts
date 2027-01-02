// Validate settings in the build process without opening a connection, reading
// application data or including credential values in a deployment error.
export function checkProductionConfig(env: NodeJS.ProcessEnv, operatorReady: boolean) {
  if (env.VERCEL_ENV !== "production") return;

  const missing: string[] = [];
  if (!operatorReady) missing.push("OPERATOR_ACCESS_KEY");
  let database: URL | undefined;
  try {
    database = new URL(env.DATABASE_URL ?? "");
  } catch {
    // URL errors can contain the connection string.
  }
  if (!database?.hostname || !["postgres:", "postgresql:"].includes(database.protocol)) {
    missing.push("DATABASE_URL");
  }

  if (env.SOURCE_STORAGE_DRIVER !== "blob") missing.push("SOURCE_STORAGE_DRIVER=blob");
  const oidc = env.BLOB_STORE_ID?.trim() && (env.VERCEL || env.VERCEL_OIDC_TOKEN?.trim());
  if (!env.BLOB_READ_WRITE_TOKEN?.trim() && !oidc) {
    missing.push("BLOB_READ_WRITE_TOKEN or BLOB_STORE_ID with Vercel OIDC");
  }
  if (missing.length) {
    throw new Error(`Invalid Vercel production configuration. Check ${missing.join(", ")}. See docs/deployment.md.`);
  }
}
