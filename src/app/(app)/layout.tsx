import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getOnboardingState } from "@/features/onboarding/queries";
// Gate only: users who are not onboarded can reach nothing in (app) but /onboarding.
// Data stays protected by RLS; this is routing, not security.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const onOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  if (!onOnboarding && (await getOnboardingState()) !== "onboarded") redirect("/onboarding");
  return children;
}
