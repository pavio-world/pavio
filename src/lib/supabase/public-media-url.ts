// Cover images live in the public bucket; only a three part path is turned into a URL.
export function coverUrl(path: string | null): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base || path.split("/").length !== 3) return null;
  return `${base}/storage/v1/object/public/public-media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

// A profile photo: only <profile id>/avatar/<file> in the public bucket becomes a URL.
export function avatarUrl(path: string | null | undefined): string | null {
  return path?.split("/")[1] === "avatar" ? coverUrl(path) : null;
}
