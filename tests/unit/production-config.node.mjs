import assert from "node:assert/strict";
import { test } from "node:test";
import { checkProductionConfig } from "../../lib/server/config/production.ts";
import { isOperatorAccessConfigured } from "../../lib/server/security/operator-auth.ts";

const production = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  DATABASE_URL: "postgresql://db.invalid/workspace",
  SOURCE_STORAGE_DRIVER: "blob",
  BLOB_STORE_ID: "fixture-store",
};

test("local, CI and preview builds need no production credentials", () => {
  for (const env of [{}, { CI: "1" }, { VERCEL: "1", VERCEL_ENV: "preview" }]) {
    checkProductionConfig(env, false);
  }
});

test("use the login validator and never echo a key or connection string", (t) => {
  const prior = process.env.OPERATOR_ACCESS_KEY;
  t.after(() => {
    if (prior === undefined) delete process.env.OPERATOR_ACCESS_KEY;
    else process.env.OPERATOR_ACCESS_KEY = prior;
  });
  for (const value of ["", "invalid".repeat(4), "invalid key".repeat(6)]) {
    process.env.OPERATOR_ACCESS_KEY = value;
    assert.throws(() => checkProductionConfig(production, isOperatorAccessConfigured()), /OPERATOR_ACCESS_KEY/);
  }
  process.env.OPERATOR_ACCESS_KEY = "a".repeat(64);
  checkProductionConfig(production, isOperatorAccessConfigured());
  for (const DATABASE_URL of ["", "invalid secret", "https://secret.invalid", "postgres:///workspace"]) {
    assert.throws(() => checkProductionConfig({ ...production, DATABASE_URL }, true),
      (error) => error.message.includes("DATABASE_URL") && !error.message.includes("secret"));
  }
});

test("accept either supported private Blob credential path and refuse ephemeral storage", () => {
  checkProductionConfig(production, true);
  checkProductionConfig({ ...production, VERCEL: "", VERCEL_OIDC_TOKEN: "fixture" }, true);
  checkProductionConfig({ ...production, BLOB_STORE_ID: "", BLOB_READ_WRITE_TOKEN: "fixture" }, true);
  assert.throws(() => checkProductionConfig({ ...production, SOURCE_STORAGE_DRIVER: "local" }, true), /SOURCE_STORAGE_DRIVER/);
  for (const env of [{ VERCEL: "" }, { BLOB_STORE_ID: " ", BLOB_READ_WRITE_TOKEN: " " }]) {
    assert.throws(() => checkProductionConfig({ ...production, ...env }, true), /BLOB_STORE_ID/);
  }
});
