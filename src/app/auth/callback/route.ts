import { NextResponse, type NextRequest } from "next/server";
import { isSafeReturnPath } from "@/features/auth/schema";
import { getOnboardingState } from "@/features/onboarding/queries";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const expired = NextResponse.redirect(new URL("/sign-in?error=link_expired", origin));
  if (!code) return expired;

  let onboarded = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return expired;
    // Pass the same client: it already holds the new session.
    // A failed lookup leaves onboarded false; the (app) layout checks again.
    onboarded = await getOnboardingState(supabase).then((s) => s === "onboarded", () => false);
  } catch (e) {
    // Log the error name only: messages can carry the code or token.
    console.error("auth callback failed", e instanceof Error ? e.name : "unknown");
    return expired;
  }
  const safeNext = isSafeReturnPath(next) ? next : undefined;
  if (!onboarded) {
    const url = new URL("/onboarding", origin);
    if (safeNext) url.searchParams.set("next", safeNext);
    return NextResponse.redirect(url);
  }
  return NextResponse.redirect(new URL(safeNext ?? "/home", origin));
}
