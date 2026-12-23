# Verified inventory rollout (review before deploying)

## Audit
- The former browser generator fabricated 2,500 product identities, age, prices, reporting windows and availability; an approved deadline did not prove stock. The generator is now test-only.
- Offset paging assumed exactly 1,000 rows per response. Keyset paging continues through an empty page, handling smaller server caps without quietly truncating results.
- A failed/initial query showed misleading zero stock and infinity for starting price; products rendered a premature 404. These states are now distinct.
- Historical listings are kept in the admin-only view, never included in active counts or public results. The compact marketplace row/card layout and search, sort, compare and pagination remain. Expired filtering belongs to admin history.
- Independent supplier dates never move merely because an old deadline was extended. Actual dates, age, stock and price come from verified rows. Reporting duration is inclusive of the confirmed reporting-window dates.

## Deploy only after staging and evidence review
1. Ensure PostgreSQL 15+ (security-invoker view), then apply the existing Drizzle migrations and new 0011 to a non-production database first. Confirm the migration journal and grants. No live database or credentials were used by this PR.
2. Obtain legitimate, issuer-permitted authorized-user stock with documented, current source confirmation. Verify actual metadata and date-only cutoff/reporting windows, authorized stock count, price, verification date and expiry. Use stable opaque internal references and listing/card IDs (not account numbers, SSNs, or customer data). Reconcile identifiers against existing checkout and legacy deadline records; do not assume generated IDs represent real stock.
3. A separately authorized database operator may populate the new catalog after review, retaining private supplier evidence outside the public catalog. Each row needs a matching deadline row, positive inventory and current verification; existing admin approval remains a separate gate. New rows must start unapproved. No importer, generated stock, bulk date rollover, payment enablement or credentials are provided here.
4. Verify with anonymous and non-admin users: can read only current approved in-stock rows; cannot insert, update, see source_reference, or query inactive records. As admin, verify inactive history and approval behavior. Confirm expired supplier cutoffs and verification cannot be revived by legacy admin deadline extensions.
5. Before launch, reconcile and independently audit the existing checkout product allowlist/reservation logic against supplier stock, including stale-cart ordering. The checkout subsystem is unchanged by this PR; do not accept payment for inventory that cannot be fulfilled or is not approved. Do not merge/deploy until this review and a genuine stock import are complete. If no records have been verified, storefront inventory is intentionally empty.
6. Run full build/type checks and browser smoke tests in staging. Test page 1, last page, search/filter, refresh error/recovery, product detail loading, empty inventory, admin history, and clean test-only 3,500/5,000 row fixture datasets. Never seed synthetic data into production.
7. The admin stock panel reports the verified active count and shortfall to 3,500; capacity is not a promise of actual stock. Hard cap is the existing TL four-digit identifier namespace (9,999 globally unique nonzero IDs), not a 2,500 generator.

## Local tests
`node --test tests/verifiedInventory.node.test.mjs` (Node 24+).
These exercise paging, exact counts, validation, date boundaries, duplicates, errors, no fallback and supplier field mapping. The optional PostgreSQL integration test uses only an in-memory PGlite database with modeled Supabase roles: install `@electric-sql/pglite` in a disposable test environment, then run `node --test tests/verifiedInventory.db.test.mjs`. Test rows never go to a remote database. Real staging RLS and browser checks remain required.

The existing npm lockfile is out of sync with package.json (`npm ci` fails before compilation). The audit successfully ran the TypeScript check and Vite production build after a local lockfile-independent dependency installation; no dependency manifests were modified. Resolve the lockfile separately before reproducible deployment.
