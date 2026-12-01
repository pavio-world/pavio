import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST only, so a link or prefetch can never sign someone out. Task 9.4 adds deleting the Acting_Cookie.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 turns the POST into a GET on the landing page.
  return NextResponse.redirect(new URL("/", request.nextUrl.origin), 303);
}
