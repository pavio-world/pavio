import { NextResponse, type NextRequest } from "next/server";
import { ACTING_COOKIE } from "@/features/acting-as/helper";
import { createClient } from "@/lib/supabase/server";

// POST only, so a link or prefetch can never sign someone out.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 turns the POST into a GET on the landing page.
  const response = NextResponse.redirect(new URL("/", request.nextUrl.origin), 303);
  response.cookies.delete(ACTING_COOKIE);
  return response;
}
