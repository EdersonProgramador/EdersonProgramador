import { strict as assert } from "node:assert";
import { test } from "node:test";
import { resolveAgencyApiUrl } from "../src/services/agencyAcademyApi";

test("usa o proxy local em desenvolvimento e a API da agência em produção", () => {
  assert.equal(resolveAgencyApiUrl("/admin/courses", false), "/admin/courses");
  assert.equal(resolveAgencyApiUrl("/admin/courses", true), "https://ederson-agencia-api.onrender.com/admin/courses");
  assert.equal(resolveAgencyApiUrl("/agency/projects", true, "https://example.test/api/"), "https://example.test/agency/projects");
  assert.throws(() => resolveAgencyApiUrl("//example.test", true));
});
