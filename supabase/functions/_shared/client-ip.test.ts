import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { getTrustedClientIp } from "./client-ip.ts";

Deno.test("trusted client address ignores spoofable forwarding headers", () => {
  const req = new Request("https://example.test", {
    headers: {
      "cf-connecting-ip": "203.0.113.8",
      "x-forwarded-for": "198.51.100.91",
      "x-real-ip": "192.0.2.77",
    },
  });
  assertEquals(getTrustedClientIp(req), "203.0.113.8");
});

Deno.test("missing or malformed trusted address does not fall back to caller input", () => {
  assertEquals(getTrustedClientIp(new Request("https://example.test", { headers: { "x-forwarded-for": "198.51.100.91" } })), null);
  assertEquals(getTrustedClientIp(new Request("https://example.test", { headers: { "cf-connecting-ip": "bad value" } })), null);
});