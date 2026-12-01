import Image from "next/image";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

const SIZES = {
  primary: [640, 229],
  secondary: [640, 220],
  wordmark: [404, 154],
  icon: [200, 220],
} as const;

type Props = { variant?: keyof typeof SIZES; className?: string };

// Both files are rendered and CSS shows one, so the logo needs no client JavaScript and cannot flash.
export function Logo({ variant = "primary", className }: Props) {
  const [width, height] = SIZES[variant];
  const img = (theme: "light" | "dark", extra: string) => (
    <Image
      src={`/brand/pavio-${theme}-${variant}.svg`}
      alt={theme === "light" ? site.name : ""}
      aria-hidden={theme === "light" ? undefined : true}
      width={width}
      height={height}
      unoptimized
      className={cn("h-auto", extra, className)}
    />
  );
  return (
    <>
      {img("light", "dark:hidden")}
      {img("dark", "hidden dark:block")}
    </>
  );
}
