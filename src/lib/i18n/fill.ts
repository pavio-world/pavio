/** Puts a count into a string that holds one `{n}` placeholder. */
export function fill(text: string, n: number): string {
  return text.replace("{n}", String(n));
}
