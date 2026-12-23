// In-memory PostgreSQL only. No production URL, credentials, or remote connections.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("catalog migration, 5000 verified rows, expired stock, approval and RLS", async () => {
  const db = new PGlite();
  try {
    // Supabase role and auth primitives are modeled locally; real staging remains necessary.
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
      CREATE FUNCTION public.has_role(actor uuid, role text) RETURNS boolean LANGUAGE sql STABLE AS
        $$ SELECT coalesce(actor = '11111111-1111-1111-1111-111111111111'::uuid AND role = 'admin', false) $$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    `);
    for (const name of [
      "0009_persistent_tradeline_purchase_deadlines.sql",
      "0010_tradeline_admin_approval.sql",
      "0011_verified_tradeline_catalog.sql"
    ]) await db.exec(await readFile(new URL(`../drizzle/migrations/${name}`, import.meta.url), "utf8"));

    const count = async () => Number((await db.query("SELECT count(*) AS n FROM public.verified_tradeline_catalog")).rows[0].n);
    await db.exec("SET ROLE anon");
    assert.equal(await count(), 0);
    await db.exec("RESET ROLE");
    await db.exec(`
      INSERT INTO public.tradeline_purchase_deadlines (listing_id,purchase_deadline,admin_approved)
      SELECT 'TL'||lpad(i::text,4,'0'), (now() AT TIME ZONE 'UTC')::date + 14, i <> 5001
      FROM generate_series(1,5005) i;
      INSERT INTO public.verified_tradeline_inventory
        (listing_id,source_reference,slug,bank_name,card_name,card_id,credit_limit,date_opened,price,availability,supplier_deadline,reporting_start,reporting_end,verified_at,verified_until)
      SELECT 'TL'||lpad(i::text,4,'0'), 'fixture:'||i,'fixture-bank-'||i,'Test Bank','Fixture card','fixture-card-'||i,25000,
        (now() AT TIME ZONE 'UTC')::date - 1000,300,CASE WHEN i = 5002 THEN 0 ELSE 4 END,
        (now() AT TIME ZONE 'UTC')::date + CASE WHEN i = 5003 THEN -1 ELSE 7 END,
        (now() AT TIME ZONE 'UTC')::date + 7,(now() AT TIME ZONE 'UTC')::date + 11,
        now() - interval '3 days',
        (now() AT TIME ZONE 'UTC')::date + CASE WHEN i = 5004 THEN -1 ELSE 7 END
      FROM generate_series(1,5004) i;
      -- TL5005 is approved in the legacy table but has no supplier record.
    `);
    await db.exec("SET ROLE anon");
    assert.equal(await count(), 5000);
    assert.equal(Number((await db.query("SELECT count(*) n FROM public.verified_tradeline_catalog WHERE listing_id > 'TL4500'")).rows[0].n), 500);
    assert.equal((await db.query("SELECT purchase_deadline = supplier_deadline AS capped FROM public.verified_tradeline_catalog WHERE listing_id = 'TL0001'")).rows[0].capped, true);
    await assert.rejects(db.query("SELECT source_reference FROM public.verified_tradeline_inventory"));
    await assert.rejects(db.exec("UPDATE public.verified_tradeline_inventory SET availability = 99 WHERE listing_id = 'TL0001'"));
    await db.exec("RESET ROLE; SET ROLE authenticated; SET test.uid = '22222222-2222-2222-2222-222222222222'");
    assert.equal(await count(), 5000);
    await assert.rejects(db.query("SELECT public.set_tradeline_approval(ARRAY['TL5001'],true)"));
    await db.exec("SET test.uid = '11111111-1111-1111-1111-111111111111'");
    assert.equal(await count(), 5004); // Historical rows accessible only to an admin.
    await db.query("SELECT public.set_tradeline_approval(ARRAY['TL0001'],false)");
    await db.exec("RESET ROLE; SET ROLE anon");
    assert.equal(await count(), 4999);
  } finally {
    await db.close();
  }
});
