import { site } from "@/config/site";
import { cn } from "@/lib/utils";

const SIZES = {
  primary: [640, 229],
  secondary: [640, 220],
  wordmark: [404, 154],
  icon: [200, 220],
} as const;

type Props = { variant?: keyof typeof SIZES; className?: string; onImage?: boolean };

// Both files are rendered and CSS shows one, so the logo needs no client JavaScript and cannot flash.
export function Logo({ variant = "primary", className, onImage = false }: Props) {
  const [width, height] = SIZES[variant];
  if (onImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- see below
      <img src={`/brand/pavio-white-${variant}.svg`} alt={site.name} width={width} height={height} className={cn("h-auto", className)} />
    );
  }
  const img = (theme: "light" | "dark", extra: string) => (
    // A plain img: next/image adds an inline style attribute, which the CSP blocks. The SVGs need no optimising.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/brand/pavio-${theme}-${variant}.svg`}
      alt={theme === "light" ? site.name : ""}
      aria-hidden={theme === "light" ? undefined : true}
      width={width}
      height={height}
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
