import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isValidContactEmail } from "./contact-validation.ts";

Deno.test("contact email length is rejected before the pattern runs", () => {
  assertEquals(isValidContactEmail("person@example.com"), true);
  assertEquals(isValidContactEmail("x".repeat(255) + "@example.com"), false);
  assertEquals(isValidContactEmail("a" + ".".repeat(100_000) + "@invalid"), false);
  assertEquals(isValidContactEmail({ email: "person@example.com" }), false);
});