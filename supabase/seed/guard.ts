/** Target guard shared by the seed scripts: they may only write to the dev `pavio` project, never to production. */
export const PAVIO_PROJECT_REF = "tmglpalznmyonaynojyy";

export function assertSeedTarget(url: string, dbUrl: string): void {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("Seed scripts never run in a production environment. Nothing was written.");
  }
  // Extra refs to refuse, comma separated (for example the pavio-prod project ref).
  const blocked = (process.env.SEED_BLOCKED_PROJECT_REFS ?? "").split(",").map((r) => r.trim()).filter(Boolean);
  for (const ref of blocked) {
    if (url.includes(ref) || dbUrl.includes(ref)) throw new Error(`Seed target matches blocked project ${ref}. Nothing was written.`);
  }
  if (!url.includes(PAVIO_PROJECT_REF) || !dbUrl.includes(PAVIO_PROJECT_REF)) {
    throw new Error(`Environment does not target the Pavio project (${PAVIO_PROJECT_REF}). Nothing was written.`);
  }
}
