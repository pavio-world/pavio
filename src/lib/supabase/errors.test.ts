import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";
import { logDbError, mapDbError, type DbErrorResult } from "./errors";

const SECRET = "SECRET-DB-TEXT";
const na = { kind: "message", key: "relationship.error.notAllowed" };
const gone = { kind: "message", key: "relationship.error.gone" };
const lbl = { kind: "field", field: "memberLabel", key: "circles.error.labelInvalid" };
const nc = { kind: "message", key: "circles.error.notConnected" };
const ht = { kind: "field", field: "handle", key: "onboarding.handleTaken" };
const f = (field: string, key: string) => ({ kind: "field", field, key });

const vm = (k: string) => ({ kind: "message", key: `vouch.error.${k}` });
const vn = vm("notAllowed");

const rows: [string, string, unknown][] = [
  ["PT403", "acting.not_allowed", na],
  ["PT403", "relationship.only_target_responds", na],
  ["PT422", "relationship.self", na],
  ["PT422", "relationship.managed_page", na],
  ["PT422", "relationship.business_to_person", na],
  ["PT422", "relationship.follow_shape", na],
  ["PT422", "relationship.connection_shape", na],
  ["PT409", "relationship.exists", { kind: "message", key: "relationship.error.exists" }],
  ["PT404", "relationship.not_found", gone],
  ["PT404", "relationship.profile_not_found", gone],
  ["PT422", "relationship.bad_transition", { kind: "message", key: "relationship.error.changed" }],
  ["23505", "circles_owner_name_uq", f("privateName", "circles.error.nameTaken")],
  ["PT422", "circle.label_required", lbl],
  ["23514", "circles_member_label_length", lbl],
  ["23514", "circles_label_when_shown", lbl],
  ["PT422", "circle.member_not_connected", nc],
  ["PT422", "circle.self", nc],
  ["23505", "circle_members_circle_member_key", { kind: "alreadyDone" }],
  ["PT422", "circle.all_followers_fixed", { kind: "generic", key: "error.generic" }],
  ["PT403", "business.must_act_as_person", { kind: "message", key: "business.error.mustActAsPerson" }],
  ["PT422", "business.limit_reached", { kind: "message", key: "business.error.limitReached" }],
  ["PT422", "profile.handle_reserved", ht],
  ["23505", "profiles_handle_uq", ht],
  ["23505", "profiles_owner_user_uq", { kind: "redirectHome" }],
  ["23514", "profiles_handle_format", f("handle", "onboarding.handleInvalid")],
  ["23514", "profiles_display_name_length", f("displayName", "onboarding.displayNameInvalid")],
  ["23514", "profiles_bio_length", f("bio", "profile.error.bioLength")],
  ["23514", "profiles_city_length", f("city", "business.error.cityLength")],
  ["23514", "business_details_category_length", f("category", "business.error.categoryLength")],
  ["23514", "profiles_what_i_do_valid", f("tags", "edit.error.tags")],
  ...(["vouch.self", "vouch.managed_page", "vouch.business_to_person", "vouch.not_eligible"].map((t) => ["PT422", t, vn]) as [string, string, unknown][]),
  ["PT403", "vouch.author_only", vn],
  ["PT403", "vouch.subject_only", vn],
  ["23505", "vouches_author_subject_key", vm("exists")],
  ["23514", "vouches_body_length", vm("bodyLength")],
  ["PT422", "content.circles_required", vm("circlesRequired")],
  ["PT422", "audience.circle_not_owned", vm("gone")],
  ["PT404", "content.not_found", vm("gone")],
  ["PT422", "vouch.top8_full", vm("top8Full")],
  ["PT422", "vouch.top8_duplicate", vm("top8Changed")],
  ["PT422", "vouch.top8_not_author", vm("top8Changed")],
  ["23505", "vouches_top8_uq", vm("top8Changed")],
  ["PT403", "view_as.not_owner", { kind: "message", key: "viewAs.error.notOwner" }],
];

describe("mapDbError", () => {
  it.each(rows)("%s %s", (code, text, expected) => {
    const got = mapDbError({ code, message: `${text} ${SECRET}` });
    expect(got).toEqual(expected);
    expect(JSON.stringify(got)).not.toContain(SECRET);
    const key = (got as { key?: string }).key;
    if (key) {
      expect(key in en).toBe(true);
      expect(key in sw).toBe(true);
    }
  });

  it("maps acting.not_allowed by scope", () => {
    const e = { code: "PT403", message: "acting.not_allowed" };
    expect(mapDbError(e, "vouch")).toEqual(vn);
    expect(mapDbError(e)).toEqual(na);
  });

  it("has all eight vouch.error keys in both catalogues, non empty", () => {
    for (const k of ["load", "notAllowed", "exists", "bodyLength", "circlesRequired", "gone", "top8Full", "top8Changed"]) {
      const key = `vouch.error.${k}` as keyof typeof en;
      expect(en[key]).toBeTruthy();
      expect(sw[key]).toBeTruthy();
    }
  });

  it("maps the content scope rows", () => {
    const m = (k: string) => ({ kind: "message", key: `content.error.${k}` });
    const g = { kind: "generic", key: "error.generic" };
    const rows: [string, string, unknown][] = [
      ["PT403", "acting.not_allowed", m("notAllowed")],
      ["PT404", "content.not_found", m("gone")],
      ["PT422", "content.circles_required", m("circlesRequired")],
      ["PT422", "audience.circle_not_owned", m("circlesRequired")],
      ["PT422", "content.immutable", g],
      ["23514", "content_items_details_valid", m("invalid")],
      ["23514", "content_items_image_path_owner", m("invalid")],
      ["23514", "content_items_cover_image_path_owner", m("invalid")],
      ["23505", "content_items_one_status_uq", g],
      ["XX000", "anything", g],
    ];
    for (const [code, message, want] of rows) expect(mapDbError({ code, message }, "content")).toEqual(want);
    for (const k of ["gone", "invalid", "circlesRequired", "notAllowed", "tooLarge", "badImage"]) {
      const key = `content.error.${k}` as keyof typeof en;
      expect(en[key]).toBeTruthy();
      expect(sw[key]).toBeTruthy();
    }
  });

  it("leaves vouch.immutable and unknown vouch codes generic", () => {
    expect(mapDbError({ code: "PT422", message: "vouch.immutable" }, "vouch")).toEqual({ kind: "generic", key: "error.generic" });
  });

  it("maps the limit error to the English sentence", () => {
    const got = mapDbError({ code: "PT422", message: "business.limit_reached" }) as { key: keyof typeof en };
    expect(en[got.key]).toBe("You can manage up to 10 business pages.");
  });

  it("gives an unknown view_as error the generic key", () => {
    expect(mapDbError({ code: "PT403", message: "view_as.other" })).toEqual({ kind: "generic", key: "error.generic" });
  });
  it("gives not_found and profile_not_found the same key", () => {
    const a = mapDbError({ code: "PT404", message: "relationship.not_found" });
    const b = mapDbError({ code: "PT404", message: "relationship.profile_not_found" });
    expect(a).toEqual(b);
  });

  it("maps PT422 search.bad_page to search.error.badPage", () => {
    expect(mapDbError({ code: "PT422", message: "search.bad_page" })).toEqual({
      kind: "message",
      key: "search.error.badPage",
    });
  });
  it.each([null, undefined, {}, { code: "42501", message: SECRET }, { code: "PT422", message: SECRET }])(
    "maps unknown error %j to error.generic",
    (e) => {
      const got: DbErrorResult = mapDbError(e);
      expect(got).toEqual({ kind: "generic", key: "error.generic" });
    },
  );
});

describe("logDbError", () => {
  afterEach(() => vi.restoreAllMocks());
  it("logs the scope and code, never the message", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logDbError("circles.create", { code: "23505", message: SECRET });
    const out = JSON.stringify(spy.mock.calls);
    expect(out).toContain("circles.create");
    expect(out).toContain("23505");
    expect(out).not.toContain(SECRET);
  });
});
