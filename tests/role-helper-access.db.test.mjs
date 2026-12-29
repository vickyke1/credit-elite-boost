import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("role helpers return only the signed-in person's own roles", async () => {
  const db = new PGlite();
  const self = "11111111-1111-1111-1111-111111111111";
  const other = "22222222-2222-2222-2222-222222222222";
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
      CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
      INSERT INTO public.user_roles VALUES
        ('${self}', 'admin'), ('${other}', 'moderator');
    `);
    await db.exec(await readFile(new URL("../drizzle/migrations/0013_restrict_role_helper_access.sql", import.meta.url), "utf8"));

    await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '${self}', false)`);
    assert.equal((await db.query(`SELECT public.has_role('${self}', 'admin') AS value`)).rows[0].value, true);
    assert.equal((await db.query(`SELECT public.has_role('${other}', 'moderator') AS value`)).rows[0].value, false);
    assert.equal(Number((await db.query(`SELECT count(*) AS n FROM public.get_user_roles('${other}') AS roles(role)`)).rows[0].n), 0);
    assert.deepEqual((await db.query(`SELECT role FROM public.get_user_roles('${self}') AS roles(role)`)).rows.map((row) => row.role), ["admin"]);

    await db.exec("RESET ROLE; SET ROLE anon");
    await assert.rejects(db.query(`SELECT public.has_role('${self}', 'admin')`));
    await assert.rejects(db.query(`SELECT * FROM public.get_user_roles('${self}')`));
  } finally {
    await db.close();
  }
});