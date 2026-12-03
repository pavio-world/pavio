/**
 * Hosted storage checks (Spec 06 task 17.4). Run with `npx tsx supabase/seed/storage-checks.ts`.
 *
 * Creates three temporary people (owner, connection, stranger), runs the checks against the Pavio
 * project, then deletes everything it made and verifies that nothing is left. Reads .env.local and
 * never prints a value from it. Refuses to run against any project but Pavio (never pavio-prod).
 * Lives in supabase/seed/ because it uses the secret key (privacy.md rule 6).
 */
import { randomBytes, randomUUID } from "node:crypto";
import { config } from "dotenv";
import pg from "pg";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const PAVIO_PROJECT_REF = "tmglpalznmyonaynojyy";
// shortcut: placeholder bytes, not a real image. Storage checks the declared type, not the bytes.
const BYTES = Buffer.from("RIFF\0\0\0\0WEBPVP8 ", "latin1");
const results: { name: string; ok: boolean; note?: string }[] = [];
const check = (name: string, ok: boolean, note?: string) => {
  results.push({ name, ok, note });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${note ? ` (${note})` : ""}`);
};

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is missing from .env.local`);
  return v;
}

const noSession = { auth: { autoRefreshToken: false, persistSession: false } };

async function main(): Promise<void> {
  config({ path: ".env.local", quiet: true });
  const url = need("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const secret = need("SUPABASE_SECRET_KEY");
  const dbUrl = need("SUPABASE_DB_URL");
  if (!url.includes(PAVIO_PROJECT_REF) || !dbUrl.includes(PAVIO_PROJECT_REF)) {
    throw new Error(`Environment does not target the Pavio project (${PAVIO_PROJECT_REF}). Nothing was written.`);
  }
  const admin = createClient(url, secret, noSession);
  const db = new pg.Client({ connectionString: dbUrl });
  await db.connect();

  const tag = randomBytes(4).toString("hex");
  const people = ["owner", "friend", "stranger"].map((role) => ({
    role,
    email: `tmp-storage-${tag}-${role}@example.com`,
    handle: `zztmp${tag}${role.slice(0, 3)}`,
    userId: "",
    profileId: randomUUID(),
    client: null as unknown as SupabaseClient,
  }));
  const [owner, friend, stranger] = people as [(typeof people)[number], (typeof people)[number], (typeof people)[number]];
  let failed = false;

  try {
    // Setup: users, profiles, signed in clients.
    for (const p of people) {
      const { data, error } = await admin.auth.admin.createUser({ email: p.email, email_confirm: true });
      if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
      p.userId = data.user.id;
      await db.query(
        `insert into public.profiles (id, type, owner_user_id, handle, display_name)
         values ($1, 'person', $2, $3, $4)`,
        [p.profileId, p.userId, p.handle, `tmp ${p.role}`],
      );
      const link = await admin.auth.admin.generateLink({ type: "magiclink", email: p.email });
      const hash = link.data?.properties?.hashed_token;
      if (!hash) throw new Error("generateLink returned no token");
      p.client = createClient(url, anonKey, noSession);
      const { error: otpError } = await p.client.auth.verifyOtp({ token_hash: hash, type: "magiclink" });
      if (otpError) throw new Error(`verifyOtp failed: ${otpError.message}`);
    }
    // friend connects with owner.
    const req = await friend.client.rpc("request_relationship", {
      p_from: friend.profileId, p_to: owner.profileId, p_type: "connection",
    });
    if (req.error) throw new Error(`request_relationship failed: ${req.error.code}`);
    const acc = await owner.client.rpc("respond_to_connection", { p_relationship_id: req.data, p_accept: true });
    if (acc.error) throw new Error(`respond_to_connection failed: ${acc.error.code}`);

    const priv = (c: SupabaseClient) => c.storage.from("private-media");
    const up = (c: SupabaseClient, bucket: string, path: string, data: Buffer = BYTES) =>
      c.storage.from(bucket).upload(path, data, { upsert: false, contentType: "image/webp", cacheControl: "300" });
    const own = (kind: string) => `${owner.profileId}/${kind}/${randomUUID()}.webp`;

    // 1. Status upload allowed.
    const statusPath = own("status");
    check("status upload to private-media is allowed", !(await up(owner.client, "private-media", statusPath)).error);

    // 2. Wrong bucket or kind refused.
    check("status in public-media refused", !!(await up(owner.client, "public-media", own("status"))).error);
    check("avatar kind in private-media refused", !!(await up(owner.client, "private-media", own("avatar"))).error);
    check("unknown kind refused", !!(await up(owner.client, "private-media", own("misc"))).error);
    check("two part path refused", !!(await up(owner.client, "private-media", `${owner.profileId}/${randomUUID()}.webp`)).error);

    // 3. Another profile's folder refused.
    check(
      "upload into another profile's folder refused",
      !!(await up(friend.client, "private-media", `${owner.profileId}/status/${randomUUID()}.webp`)).error,
    );

    // 4. Connections only signed URL: friend yes, stranger no.
    const item = await owner.client.rpc("create_content_item", {
      p_owner: owner.profileId, p_type: "status",
      p_details: { text: "tmp", image_path: statusPath, expires_in: "24h" }, p_audience: "connections",
    });
    if (item.error) throw new Error(`create status failed: ${item.error.code}`);
    const itemId = item.data as string;
    const friendSigned = await priv(friend.client).createSignedUrl(statusPath, 300);
    check("connection can sign a connections-only photo", !friendSigned.error && !!friendSigned.data?.signedUrl);
    if (friendSigned.data?.signedUrl) {
      const res = await fetch(friendSigned.data.signedUrl);
      check("signed URL downloads for the connection", res.status === 200, `status ${res.status}`);
    }
    check("stranger cannot sign it", !!(await priv(stranger.client).createSignedUrl(statusPath, 300)).error);
    const anonClient = createClient(url, anonKey, noSession);
    check("signed out visitor cannot sign it", !!(await priv(anonClient).createSignedUrl(statusPath, 300)).error);

    // 5. Signed URL lifetime: the token carries exp - iat. Waiting 300 s is not done.
    const token = new URL(friendSigned.data?.signedUrl ?? "http://x").searchParams.get("token") ?? "";
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "e30", "base64url").toString()) as { exp?: number; iat?: number };
    const life = (claims.exp ?? 0) - Math.floor(Date.now() / 1000);
    check("signed URL token expires in about 300 seconds", life > 280 && life <= 300, `exp in ${life}s`);

    // 6. Expired Update photo. The write trigger recomputes expires_at from created_at, so backdate
    //    created_at (temporary row only, as the database owner) and the 24h preset is then past.
    await db.query(`update public.content_items set created_at = now() - interval '2 days' where id = $1`, [itemId]);
    const { rows: exp } = await db.query<{ gone: boolean }>(`select expires_at < now() as gone from public.content_items where id = $1`, [itemId]);
    check("test setup: the Update is expired", exp[0]?.gone === true);
    check("connection cannot sign an expired Update photo", !!(await priv(friend.client).createSignedUrl(statusPath, 300)).error);
    check("owner still can sign it", !(await priv(owner.client).createSignedUrl(statusPath, 300)).error);

    // 7. Deleted item: row first, then file; the file must be gone.
    const del = await owner.client.from("content_items").delete().eq("id", itemId).select("id");
    check("owner deletes the item row", !del.error && del.data?.length === 1);
    const rm = await priv(owner.client).remove([statusPath]);
    check("owner removes the file", !rm.error && (rm.data?.length ?? 0) === 1);
    check("the file is gone", !!(await priv(admin).download(statusPath)).error);
    check("a signed URL for it no longer works", !!(await priv(owner.client).createSignedUrl(statusPath, 300)).error);

    // 8. removeUnreferenced logic (src/features/content/storage.ts, mirrored: that file is server-only
    //    and reads cookies, so it cannot run from a script). Old orphan goes, referenced and fresh stay.
    const refPath = own("gallery");
    const oldOrphan = own("gallery");
    const freshOrphan = own("gallery");
    for (const p of [refPath, oldOrphan, freshOrphan]) {
      if ((await up(owner.client, "private-media", p)).error) throw new Error("gallery upload failed");
    }
    const g = await owner.client.rpc("create_content_item", {
      p_owner: owner.profileId, p_type: "gallery", p_details: { image_path: refPath }, p_audience: "connections",
    });
    if (g.error) throw new Error(`create gallery failed: ${g.error.code}`);
    await db.query(
      `update storage.objects set created_at = now() - interval '2 hours'
       where bucket_id = 'private-media' and name = any($1)`,
      [[refPath, oldOrphan]],
    );
    const dir = `${owner.profileId}/gallery`;
    const listed = await priv(owner.client).list(dir, { limit: 100 });
    const rows = await owner.client.rpc("page_items", { p_owner: owner.profileId, p_viewer: owner.profileId });
    const referenced = new Set(
      ((rows.data ?? []) as { details?: { image_path?: string } }[]).map((r) => r.details?.image_path).filter(Boolean),
    );
    const cutoff = Date.now() - 60 * 60 * 1000;
    const stale = (listed.data ?? [])
      .filter((f) => f.created_at && Date.parse(f.created_at) < cutoff)
      .map((f) => `${dir}/${f.name}`)
      .filter((p) => !referenced.has(p));
    check("sweep selects exactly the old orphan", stale.length === 1 && stale[0] === oldOrphan, `${stale.length} selected`);
    await priv(owner.client).remove(stale);
    check("old unreferenced file is removed", !!(await priv(admin).download(oldOrphan)).error);
    check("referenced file is kept", !(await priv(admin).download(refPath)).error);
    check("fresh unreferenced file is kept", !(await priv(admin).download(freshOrphan)).error);

    // 9. Upload size limit finding.
    const { rows: bucket } = await db.query<{ file_size_limit: string }>(
      `select file_size_limit from storage.buckets where id = 'private-media'`,
    );
    const limit = Number(bucket[0]?.file_size_limit);
    console.log(`INFO  private-media file_size_limit = ${limit} bytes`);
    const over = await up(owner.client, "private-media", own("gallery"), Buffer.alloc(limit + 1));
    check("a file over the bucket limit is refused", !!over.error, over.error?.message);
    const small = await up(owner.client, "private-media", own("gallery"), Buffer.alloc(4 * 1024 * 1024));
    check("a 4 MB file is accepted", !small.error, small.error?.message);
  } catch (e) {
    failed = true;
    console.error("ABORTED:", e instanceof Error ? e.message : "unknown error");
  } finally {
    // Cleanup: files through the Storage API, then the auth users (profiles, items and
    // relationships cascade), then verify nothing remains.
    const ids = people.map((p) => p.profileId);
    for (const p of people) {
      for (const kind of ["gallery", "status"]) {
        const { data } = await admin.storage.from("private-media").list(`${p.profileId}/${kind}`, { limit: 1000 });
        if (data?.length) await admin.storage.from("private-media").remove(data.map((f) => `${p.profileId}/${kind}/${f.name}`));
      }
      if (p.userId) await admin.auth.admin.deleteUser(p.userId);
    }
    const count = async (sql: string, args: unknown[]) => Number((await db.query<{ n: string }>(sql, args)).rows[0]?.n ?? 0);
    const left = {
      profiles: await count(`select count(*) n from public.profiles where id = any($1)`, [ids]),
      items: await count(`select count(*) n from public.content_items where owner_profile_id = any($1)`, [ids]),
      relationships: await count(
        `select count(*) n from public.relationships where requester_profile_id = any($1) or target_profile_id = any($1)`, [ids]),
      objects: await count(`select count(*) n from storage.objects where bucket_id in ('private-media','public-media') and split_part(name,'/',1) = any($1::text[])`, [ids]),
      users: await count(`select count(*) n from auth.users where email like $1`, [`tmp-storage-${tag}-%`]),
    };
    check("cleanup: no temporary data left", Object.values(left).every((n) => n === 0), JSON.stringify(left));
    await db.end();
  }
  const bad = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - bad} passed, ${bad} failed`);
  if (bad > 0 || failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error("storage checks failed:", e instanceof Error ? e.message : "unknown error");
  process.exitCode = 1;
});
