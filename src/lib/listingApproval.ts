// Only listings an admin approved appear in the shop; unknown listings stay hidden.
export function filterApproved<T extends { id: string }>(inventory: T[], rows: { listing_id: string; admin_approved: boolean }[]): T[] {
  const approved = new Set(rows.filter(row => row.admin_approved).map(row => row.listing_id));
  return inventory.filter(item => approved.has(item.id));
}
