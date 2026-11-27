import { expect, test } from "bun:test";
import { filterApproved } from "../src/lib/listingApproval";
const items = [{ id: "A" }, { id: "B" }, { id: "C" }];
test("only admin-approved listings appear", () => {
  expect(filterApproved(items, [{ listing_id: "A", admin_approved: true }, { listing_id: "B", admin_approved: false }]).map(i => i.id)).toEqual(["A"]);
});
test("listings with no approval record stay hidden", () => {
  expect(filterApproved(items, [])).toEqual([]);
});
