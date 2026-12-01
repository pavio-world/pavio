import { uuidSchema } from "@/lib/validation";

// The only circle URL builder: URLs carry the uuid, never a circle name.
export function circleHref(id: string): string {
  return `/circles/${uuidSchema.parse(id)}`;
}
