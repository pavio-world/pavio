import { NextResponse, type NextRequest } from "next/server";
import { isSafeReturnPath } from "@/features/auth/schema";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const expired = NextResponse.redirect(new URL("/sign-in?error=link_expired", origin));
  if (!code) return expired;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return expired;
  } catch (e) {
    // Log the error name only: messages can carry the code or token.
    console.error("auth callback failed", e instanceof Error ? e.name : "unknown");
    return expired;
  }
  // Task 8.6 adds routing by onboarding state.
  return NextResponse.redirect(new URL(isSafeReturnPath(next) ? next : "/home", origin));
}
