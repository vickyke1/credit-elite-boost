import test from "node:test";
import assert from "node:assert/strict";
import { getInventory, isActiveRow, loadInventoryPages, toTradeline } from "../src/lib/verifiedInventory.ts";
import { isDeadlineExpired } from "../src/lib/purchaseDeadlines.ts";

const today = "2026-12-22";
const row = (id, overrides = {}) => ({
  listing_id: `TL${String(id).padStart(4, "0")}`,
  slug: `test-bank-${id}`,
  card_id: `test-card-${id}`,
  bank_name: "Synthetic Test Bank", card_name: "Synthetic test card",
  credit_limit: 25000, date_opened: "2016-12-22", price: 300.50,
  availability: 4, purchase_deadline: "2026-12-22", supplier_deadline: "2026-12-23",
  reporting_start: "2026-12-23", reporting_end: "2026-12-27",
  verified_at: "2026-12-21T12:00:00Z", verified_until: "2026-12-22",
  admin_approved: true, ...overrides
});

for (const count of [3500, 5000]) {
  test(`reads all ${count} verified test rows through a capped, ordered API`, async () => {
    const source = Array.from({ length: count }, (_, i) => row(i + 1));
    let calls = 0;
    const rows = await loadInventoryPages(after => {
      calls++;
      const start = after ? source.findIndex(item => item.listing_id === after) + 1 : 0;
      return Promise.resolve(source.slice(start, start + 137)); // deliberately below requested 500
    });
    assert.equal(rows.length, count);
    assert.equal(getInventory(rows, today).inventory.length, count);
    assert.equal(rows.at(-1).listing_id, `TL${String(count).padStart(4, "0")}`);
    assert.equal(calls, Math.ceil(count / 137) + 1);
  });
}
test("empty source is genuinely empty; no synthetic fallback", async () => {
  assert.deepEqual(getInventory(await loadInventoryPages(() => Promise.resolve([])), today), { inventory: [], allInventory: [] });
});
test("duplicate, out-of-order and partial pages fail closed", async () => {
  await assert.rejects(loadInventoryPages(() => Promise.resolve([row(1)])), /duplicated/);
  await assert.rejects(loadInventoryPages(() => Promise.resolve([row(2), row(1)])), /out of order/);
  await assert.rejects(loadInventoryPages(after => after ? Promise.reject(new Error("offline")) : Promise.resolve([row(1)])), /offline/);
});
test("only approved, current, in-stock and valid records are active", () => {
  const items = [
    row(1), row(2, {admin_approved: false}), row(3, {availability: 0}),
    row(4, {purchase_deadline: "2026-12-21"}),
    row(5, {verified_until: "2026-12-21"}),
    row(6, {purchase_deadline: "2026-12-24"}),
    row(7, {verified_at: ""}), row(8, {date_opened: "2026-02-30"}),
    row(9, {reporting_end: "2026-12-22"}),
    row(10, {verified_at: "2026-12-23T01:00:00Z"}),
  ];
  const result = getInventory(items, today);
  assert.deepEqual(result.inventory.map(item => item.id), ["TL0001"]);
  assert.deepEqual(result.allInventory.map(item => item.id), ["TL0001", "TL0002", "TL0003", "TL0004", "TL0005"]);
});
test("expires at the next UTC day, including verification expiry", () => {
  assert.equal(isActiveRow(row(1), today), true);
  assert.equal(isActiveRow(row(1), "2026-12-23"), false);
  assert.equal(isActiveRow(row(1, {purchase_deadline:"2026-12-23"}), "2026-12-23"), false);
});
test("maps supplier dates, requested reporting range, age and actual pricing", () => {
  const t = toTradeline(row(1), today);
  assert.equal(t.reportingPeriod, "1 day–2 weeks");
  assert.equal(t.firstReportingPeriod, "12/23/2026 – 12/27/2026");
  assert.equal(t.purchaseDeadline, "12/22/2026");
  assert.equal(t.age, "10y 0m");
  assert.equal(t.price, 300.5);
  assert.equal(toTradeline(row(2, {reporting_end: "2026-12-23"}), today).reportingPeriod, "1 day–2 weeks");
  assert.equal(toTradeline(row(3, {reporting_end: "2027-01-05"}), today).reportingPeriod, "1 day–2 weeks");
});
test("duplicate identifiers are rejected", () => {
  for (const overrides of [{listing_id: "TL0001"}, {card_id: "test-card-1"}, {slug: "test-bank-1"}]) {
    assert.throws(() => getInventory([row(1), row(2, overrides)], today), /Duplicate inventory identifier/);
  }
});
test("invalid date values are not treated as current deadlines", () => {
  for (const input of ["", "garbage", "2026-02-30", "12/32/2026"]) assert.equal(isDeadlineExpired(input, today), true);
  assert.equal(isDeadlineExpired("12/22/2026", today), false);
});
