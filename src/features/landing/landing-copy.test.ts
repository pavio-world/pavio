import { describe, expect, it } from "vitest";
import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";
import { COPY_KEYS } from "./landing-copy";

describe("landing copy", () => {
  it.each(COPY_KEYS)("%s exists in English and Kiswahili", (k) => {
    const key = `landing.s.${k}` as keyof typeof en;
    expect(en[key]).toBeTruthy();
    expect(sw[key]).toBeTruthy();
  });
});
