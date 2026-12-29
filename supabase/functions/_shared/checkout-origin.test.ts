import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { getAllowedCheckoutOrigin } from "./checkout-origin.ts";

Deno.test("checkout accepts only an exact approved origin", () => {
  assertEquals(getAllowedCheckoutOrigin("https://cpncreditboost.com/path?x=1"), "https://cpncreditboost.com");
  assertEquals(getAllowedCheckoutOrigin("https://cpncreditboost.com.attacker.test"), "https://cpncreditboost.com");
  assertEquals(getAllowedCheckoutOrigin("https://www.cpncreditboost.com"), "https://www.cpncreditboost.com");
  assertEquals(getAllowedCheckoutOrigin("javascript:alert(1)"), "https://cpncreditboost.com");
});