import test from "node:test";
import assert from "node:assert/strict";
import { validAdminCredentials } from "../src/lib/auth";

test("admin credentials require exact configured email and password", () => {
  const previousEmail = process.env.ADMIN_EMAIL;
  const previousPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_EMAIL = "owner@example.test";
  process.env.ADMIN_PASSWORD = "test-password";
  try {
    assert.equal(validAdminCredentials("owner@example.test", "test-password"), true);
    assert.equal(validAdminCredentials("customer@example.test", "test-password"), false);
    assert.equal(validAdminCredentials("owner@example.test", "wrong-password"), false);
  } finally {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = previousEmail;
    if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = previousPassword;
  }
});
