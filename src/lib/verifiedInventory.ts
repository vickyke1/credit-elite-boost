import type { Tradeline } from "../utils/tradelineData";

export type VerifiedTradelineRow = {
  listing_id: string;
  slug: string;
  bank_name: string;
  card_name: string;
  card_id: string;
  credit_limit: number;
  date_opened: string;
  price: number;
  availability: number;
  purchase_deadline: string;
  supplier_deadline: string;
  reporting_start: string;
  reporting_end: string;
  verified_at: string;
  verified_until: string;
  admin_approved: boolean;
};

const dayMs = 86400000;
export const todayUTC = () => new Date().toISOString().slice(0, 10);
const parseDate = (value: string) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
};
const displayDate = (value: string) => {
  const [year, month, day] = value.split("-");
  return `${month}/${day}/${year}`;
};

export function isValidRow(row: VerifiedTradelineRow, today = todayUTC()): boolean {
  const verifiedTime = Date.parse(row.verified_at);
  const dates = [row.date_opened, row.purchase_deadline, row.supplier_deadline, row.reporting_start, row.reporting_end, row.verified_until, today];
  return dates.every(date => Number.isFinite(parseDate(date))) &&
    Number.isFinite(verifiedTime) && new Date(verifiedTime).toISOString().slice(0, 10) <= today &&
    row.date_opened <= new Date(verifiedTime).toISOString().slice(0, 10) &&
    row.verified_until >= new Date(verifiedTime).toISOString().slice(0, 10) &&
    row.purchase_deadline <= row.supplier_deadline && row.supplier_deadline <= row.reporting_start &&
    row.reporting_start <= row.reporting_end &&
    /^TL[0-9]{4}$/.test(row.listing_id) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) &&
    [row.bank_name, row.card_name, row.card_id].every(value => typeof value === "string" && value.trim().length > 0) &&
    Number.isSafeInteger(row.credit_limit) && row.credit_limit > 0 &&
    Number.isFinite(row.price) && row.price > 0 &&
    Number.isSafeInteger(row.availability) && row.availability >= 0;
}

export function isActiveRow(row: VerifiedTradelineRow, today = todayUTC()): boolean {
  return isValidRow(row, today) && row.admin_approved === true && row.availability > 0 &&
    row.purchase_deadline >= today && row.verified_until >= today;
}

export function toTradeline(row: VerifiedTradelineRow, today = todayUTC()): Tradeline {
  const opened = new Date(row.date_opened + "T00:00:00Z");
  const now = new Date(today + "T00:00:00Z");
  const months = Math.max(0, (now.getUTCFullYear() - opened.getUTCFullYear()) * 12 +
    now.getUTCMonth() - opened.getUTCMonth() - Number(now.getUTCDate() < opened.getUTCDate()));
  const reportingDays = (parseDate(row.reporting_end) - parseDate(row.reporting_start)) / dayMs + 1;
  return {
    id: row.listing_id, slug: row.slug, bankName: row.bank_name, cardName: row.card_name,
    cardId: row.card_id, creditLimit: row.credit_limit, dateOpened: displayDate(row.date_opened),
    purchaseDeadline: displayDate(row.purchase_deadline),
    reportingPeriod: `${reportingDays} day${reportingDays === 1 ? "" : "s"}`,
    firstReportingPeriod: `${displayDate(row.reporting_start)} – ${displayDate(row.reporting_end)}`,
    availability: row.availability, price: row.price, age: `${Math.floor(months / 12)}y ${months % 12}m`,
    ageInYears: months / 12,
    description: `${row.bank_name} account · Supplier-confirmed reporting window ${displayDate(row.reporting_start)} – ${displayDate(row.reporting_end)}. Credit results and posting are not guaranteed.`,
    status: row.availability > 3 ? "available" : row.availability > 0 ? "limited" : "sold-out",
  };
}

// Keyset paging avoids offset drift and works even if the server's page cap is
// lower than the requested limit. Never return a partial result on failure.
export async function loadInventoryPages<T extends { listing_id: string }>(
  fetchPage: (after: string | undefined) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await fetchPage(cursor);
    if (!page.length) return rows;
    for (const row of page) {
      if (!row.listing_id || (cursor !== undefined && row.listing_id <= cursor)) {
        throw new Error("Inventory page was duplicated or out of order");
      }
      rows.push(row);
      cursor = row.listing_id;
    }
  }
}

export function getInventory(rows: VerifiedTradelineRow[], today = todayUTC()) {
  const ids = new Set<string>(), cards = new Set<string>(), slugs = new Set<string>();
  const allInventory: Tradeline[] = [], inventory: Tradeline[] = [];
  for (const row of rows) {
    if (!isValidRow(row, today)) continue;
    if (ids.has(row.listing_id) || cards.has(row.card_id) || slugs.has(row.slug)) {
      throw new Error("Duplicate inventory identifier");
    }
    ids.add(row.listing_id); cards.add(row.card_id); slugs.add(row.slug);
    const item = toTradeline(row, today);
    allInventory.push(item);
    if (isActiveRow(row, today)) inventory.push(item);
  }
  return { inventory, allInventory };
}
