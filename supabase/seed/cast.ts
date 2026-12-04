/**
 * The demo cast for the Pavio seed (Spec 00, Req 27, design "Seed Design").
 *
 * Everything here is invented. Every row has a fixed uuid so the seed can upsert by id and a second run
 * changes nothing. The only rows without a fixed id are the automatic "all followers" circles, which the
 * database creates itself when a business profile is inserted.
 *
 * This file holds data only: no secrets, no database access.
 */

export const DEMO_EMAIL_DOMAIN = "demo.pavio.world";

/** Handle of a cast profile; used to cross reference rows without repeating uuids. */
export type CastHandle =
  | "amina"
  | "brian"
  | "zawadi"
  | "otieno"
  | "wanjiru"
  | "kahawacorner"
  | "shambafresh"
  | "pwaniroasters"
  | "njoki"
  | CoffeeStallHandle;

/** Handles may not hold hyphens (profiles_handle_format), so the filler stalls use underscores. */
export type CoffeeStallHandle = `coffee_stall_${string}`;

export type DotColour = "terracotta" | "cherry" | "mustard" | "jade" | "lagoon" | "violet";
export type Audience = "public" | "connections" | "circles";

/** Filler "Demo Coffee Stall" businesses 01 to 20, so one broad word ("coffee") fills a second results page. */
const STALL_NUMBERS = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, "0"));
const stallHandle = (nn: string): CoffeeStallHandle => `coffee_stall_${nn}`;

/** Fixed profile ids. */
export const PROFILE_IDS: Readonly<Record<CastHandle, string>> = {
  amina: "00000000-0000-4000-8000-000000000001",
  brian: "00000000-0000-4000-8000-000000000002",
  zawadi: "00000000-0000-4000-8000-000000000003",
  otieno: "00000000-0000-4000-8000-000000000004",
  wanjiru: "00000000-0000-4000-8000-000000000005",
  kahawacorner: "00000000-0000-4000-8000-000000000006",
  shambafresh: "00000000-0000-4000-8000-000000000007",
  pwaniroasters: "00000000-0000-4000-8000-000000000008",
  njoki: "00000000-0000-4000-8000-000000000009",
  ...Object.fromEntries(STALL_NUMBERS.map((nn) => [stallHandle(nn), `00000000-0000-4000-8000-0000000001${nn}`])),
} as Record<CastHandle, string>;

// ---------------------------------------------------------------------------------------------
// Auth users (Req 27.8). One per person; the seed looks them up by email.
// ---------------------------------------------------------------------------------------------

export type PersonHandle = "amina" | "brian" | "zawadi" | "otieno" | "wanjiru" | "njoki";

export const DEMO_EMAILS: Readonly<Record<PersonHandle, string>> = {
  amina: `amina@${DEMO_EMAIL_DOMAIN}`,
  brian: `brian@${DEMO_EMAIL_DOMAIN}`,
  zawadi: `zawadi@${DEMO_EMAIL_DOMAIN}`,
  otieno: `otieno@${DEMO_EMAIL_DOMAIN}`,
  wanjiru: `wanjiru@${DEMO_EMAIL_DOMAIN}`,
  njoki: `njoki@${DEMO_EMAIL_DOMAIN}`,
};

// ---------------------------------------------------------------------------------------------
// Profiles (Req 27.2, 27.3)
// ---------------------------------------------------------------------------------------------

export interface CastProfile {
  readonly id: string;
  readonly type: "person" | "business";
  readonly handle: CastHandle;
  readonly displayName: string;
  readonly bio: string;
  readonly city: string;
  /** ISO 3166-1 alpha-2, upper case. */
  readonly country: string;
  readonly preferredLanguage: "en" | "sw";
  readonly dotColour: DotColour;
  /** Lower case, trimmed; these drive search. */
  readonly whatIDo: readonly string[];
  /** Email of the owning login for a person; null for a business. */
  readonly ownerEmail: string | null;
}

const STALL_CITIES = ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Nyeri"] as const;
const STALL_TAGS = ["espresso", "tea", "pastries", "roastery"] as const;

export const PROFILES: readonly CastProfile[] = [
  {
    id: PROFILE_IDS.amina,
    type: "person",
    handle: "amina",
    displayName: "Amina Wekesa",
    bio: "Nutritionist in Nairobi. I help busy people eat well with food they already love.",
    city: "Nairobi",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "jade",
    whatIDo: ["nutritionist", "meal plans", "gut health"],
    ownerEmail: DEMO_EMAILS.amina,
  },
  {
    id: PROFILE_IDS.brian,
    type: "person",
    handle: "brian",
    displayName: "Brian Kamau",
    bio: "Founder and angel investor. Building small fintech tools for market traders.",
    city: "Nairobi",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "lagoon",
    whatIDo: ["founder", "fintech", "angel investor"],
    ownerEmail: DEMO_EMAILS.brian,
  },
  {
    id: PROFILE_IDS.zawadi,
    type: "person",
    handle: "zawadi",
    displayName: "Zawadi Achieng",
    bio: "Photographer. Portraits, weddings and festivals along the coast.",
    city: "Mombasa",
    country: "KE",
    preferredLanguage: "sw",
    dotColour: "mustard",
    whatIDo: ["photographer", "portraits", "events"],
    ownerEmail: DEMO_EMAILS.zawadi,
  },
  {
    id: PROFILE_IDS.otieno,
    type: "person",
    handle: "otieno",
    displayName: "Otieno Ouma",
    bio: "Plumber in Kisumu. Solar water heaters fitted and repaired.",
    city: "Kisumu",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "cherry",
    whatIDo: ["plumber", "solar water heaters"],
    ownerEmail: DEMO_EMAILS.otieno,
  },
  {
    id: PROFILE_IDS.wanjiru,
    type: "person",
    handle: "wanjiru",
    displayName: "Wanjiru Njeri",
    bio: "Software engineer who mentors people starting out in tech.",
    city: "Nakuru",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "violet",
    whatIDo: ["software engineer", "mentor"],
    ownerEmail: DEMO_EMAILS.wanjiru,
  },
  {
    id: PROFILE_IDS.kahawacorner,
    type: "business",
    handle: "kahawacorner",
    displayName: "Kahawa Corner",
    bio: "Neighbourhood cafe. Single origin coffee, all day breakfast and fast wifi.",
    city: "Nairobi",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "terracotta",
    whatIDo: ["coffee", "breakfast", "wifi"],
    ownerEmail: null,
  },
  {
    id: PROFILE_IDS.shambafresh,
    type: "business",
    handle: "shambafresh",
    displayName: "Shamba Fresh Supplies",
    bio: "Fresh produce from smallholder farms, delivered to cafes and restaurants.",
    city: "Kisumu",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "jade",
    whatIDo: ["fresh produce", "wholesale"],
    ownerEmail: null,
  },
  {
    id: PROFILE_IDS.pwaniroasters,
    type: "business",
    handle: "pwaniroasters",
    displayName: "Pwani Roasters",
    bio: "Seafront cafe and small batch roastery. Coffee roasted on site, breakfast until noon.",
    city: "Mombasa",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "lagoon",
    whatIDo: ["coffee", "breakfast", "seafront"],
    ownerEmail: null,
  },
  {
    id: PROFILE_IDS.njoki,
    type: "person",
    handle: "njoki",
    displayName: "Njoki Mwangi",
    bio: "Investor. I back early-stage African startups and do not build them.",
    city: "Nairobi",
    country: "KE",
    preferredLanguage: "en",
    dotColour: "cherry",
    whatIDo: ["investor", "venture capital", "seed funding"],
    ownerEmail: DEMO_EMAILS.njoki,
  },
  ...STALL_NUMBERS.map((nn, i): CastProfile => ({
    id: PROFILE_IDS[stallHandle(nn)],
    type: "business",
    handle: stallHandle(nn),
    displayName: `Demo Coffee Stall ${nn}`,
    bio: "Demo listing used to test search pages. Invented business.",
    city: STALL_CITIES[i % STALL_CITIES.length]!,
    country: "KE",
    preferredLanguage: "en",
    dotColour: "terracotta",
    whatIDo: ["coffee", STALL_TAGS[i % STALL_TAGS.length]!],
    ownerEmail: null,
  })),
];

// ---------------------------------------------------------------------------------------------
// Business details and managers (Req 27.3)
// ---------------------------------------------------------------------------------------------

export interface CastBusinessDetails {
  readonly id: string;
  readonly profile: CastHandle;
  readonly category: string;
  readonly phone: string;
  readonly website: string;
  /** Keys mon..sun; null means closed. Matches private.opening_hours_valid. */
  readonly openingHours: Readonly<Record<string, { open: string; close: string } | null>>;
  readonly address: string;
}

export const BUSINESS_DETAILS: readonly CastBusinessDetails[] = [
  {
    id: "00000000-0000-4000-8000-0000000000b1",
    profile: "kahawacorner",
    category: "Cafe",
    phone: "+254 700 000 101",
    website: "https://kahawacorner.example.com",
    openingHours: {
      mon: { open: "07:00", close: "19:00" },
      tue: { open: "07:00", close: "19:00" },
      wed: { open: "07:00", close: "19:00" },
      thu: { open: "07:00", close: "19:00" },
      fri: { open: "07:00", close: "21:00" },
      sat: { open: "08:00", close: "21:00" },
      sun: null,
    },
    address: "12 Mwanzi Road, Nairobi",
  },
  {
    id: "00000000-0000-4000-8000-0000000000b2",
    profile: "shambafresh",
    category: "Food supplier",
    phone: "+254 700 000 102",
    website: "https://shambafresh.example.com",
    openingHours: {
      mon: { open: "06:00", close: "17:00" },
      tue: { open: "06:00", close: "17:00" },
      wed: { open: "06:00", close: "17:00" },
      thu: { open: "06:00", close: "17:00" },
      fri: { open: "06:00", close: "17:00" },
      sat: { open: "06:00", close: "13:00" },
      sun: null,
    },
    address: "Kibuye Market Road, Kisumu",
  },
  {
    id: "00000000-0000-4000-8000-0000000000b3",
    profile: "pwaniroasters",
    category: "Cafe",
    phone: "+254 700 000 103",
    website: "https://pwaniroasters.example.com",
    openingHours: {
      mon: { open: "07:00", close: "18:00" },
      tue: { open: "07:00", close: "18:00" },
      wed: { open: "07:00", close: "18:00" },
      thu: { open: "07:00", close: "18:00" },
      fri: { open: "07:00", close: "20:00" },
      sat: { open: "07:00", close: "20:00" },
      sun: { open: "08:00", close: "16:00" },
    },
    address: "4 Nyali Beach Road, Mombasa",
  },
  ...STALL_NUMBERS.map((nn, i): CastBusinessDetails => ({
    id: `00000000-0000-4000-8000-0000000002${nn}`,
    profile: stallHandle(nn),
    category: "Cafe",
    phone: `+254 700 001 ${String(i + 1).padStart(3, "0")}`,
    website: `https://coffee-stall-${nn}.example.com`,
    openingHours: {
      mon: { open: "08:00", close: "17:00" },
      tue: { open: "08:00", close: "17:00" },
      wed: { open: "08:00", close: "17:00" },
      thu: { open: "08:00", close: "17:00" },
      fri: { open: "08:00", close: "17:00" },
      sat: null,
      sun: null,
    },
    address: `${i + 1} Demo Street, ${STALL_CITIES[i % STALL_CITIES.length]!}`,
  })),
];

export interface CastProfileManager {
  readonly id: string;
  readonly profile: CastHandle;
  /** The person whose login manages the business. */
  readonly user: PersonHandle;
  readonly role: "owner" | "manager";
}

export const PROFILE_MANAGERS: readonly CastProfileManager[] = [
  { id: "00000000-0000-4000-8000-0000000000c1", profile: "kahawacorner", user: "brian", role: "owner" },
  { id: "00000000-0000-4000-8000-0000000000c2", profile: "kahawacorner", user: "wanjiru", role: "manager" },
  { id: "00000000-0000-4000-8000-0000000000c3", profile: "shambafresh", user: "otieno", role: "owner" },
  // A business needs an owner row to exist (profile_business_needs_owner), so Zawadi owns Pwani Roasters
  // and Wanjiru owns every filler stall. Neither connects to or follows what she manages.
  { id: "00000000-0000-4000-8000-0000000000c4", profile: "pwaniroasters", user: "zawadi", role: "owner" },
  ...STALL_NUMBERS.map((nn): CastProfileManager => ({
    id: `00000000-0000-4000-8000-0000000003${nn}`,
    profile: stallHandle(nn),
    user: "wanjiru",
    role: "owner",
  })),
];

// ---------------------------------------------------------------------------------------------
// Relationships (Req 27.4). Inserted with "where not exists" on the unordered pair and type, so
// they carry no fixed id; the pair and type identify them.
// ---------------------------------------------------------------------------------------------

export interface CastRelationship {
  readonly requester: CastHandle;
  readonly target: CastHandle;
  readonly type: "connection" | "follow";
  /** Connections are always inserted as pending; "accepted" makes the seed accept them afterwards. */
  readonly finalStatus: "pending" | "accepted";
}

export const RELATIONSHIPS: readonly CastRelationship[] = [
  // Accepted connections between people
  { requester: "amina", target: "brian", type: "connection", finalStatus: "accepted" },
  { requester: "amina", target: "zawadi", type: "connection", finalStatus: "accepted" },
  { requester: "amina", target: "wanjiru", type: "connection", finalStatus: "accepted" },
  { requester: "brian", target: "zawadi", type: "connection", finalStatus: "accepted" },
  { requester: "brian", target: "otieno", type: "connection", finalStatus: "accepted" },
  // Njoki is an investor who is not a founder
  { requester: "amina", target: "njoki", type: "connection", finalStatus: "accepted" },
  // Pending request
  { requester: "wanjiru", target: "otieno", type: "connection", finalStatus: "pending" },
  // Business to business connection
  { requester: "kahawacorner", target: "shambafresh", type: "connection", finalStatus: "accepted" },
  // Follows to the cafe (Brian owns it, so he cannot follow it)
  { requester: "amina", target: "kahawacorner", type: "follow", finalStatus: "accepted" },
  { requester: "zawadi", target: "kahawacorner", type: "follow", finalStatus: "accepted" },
  { requester: "otieno", target: "kahawacorner", type: "follow", finalStatus: "accepted" },
];

// ---------------------------------------------------------------------------------------------
// Circles (Req 27.5). The automatic "all followers" circle of Kahawa Corner is created by the
// database, so it is not listed here and has no fixed id.
// ---------------------------------------------------------------------------------------------

export interface CastCircle {
  readonly id: string;
  readonly owner: CastHandle;
  readonly privateName: string;
  readonly showMemberLabel: boolean;
  /** Null when the switch is off. When on, differs from privateName for at least one circle. */
  readonly memberLabel: string | null;
  readonly members: readonly CastHandle[];
}

export const CIRCLES: readonly CastCircle[] = [
  {
    id: "00000000-0000-4000-8000-0000000000d1",
    owner: "amina",
    privateName: "family",
    showMemberLabel: true,
    memberLabel: "Fam",
    members: ["wanjiru"],
  },
  {
    id: "00000000-0000-4000-8000-0000000000d2",
    owner: "amina",
    privateName: "close friends",
    showMemberLabel: false,
    memberLabel: null,
    members: ["zawadi"],
  },
  {
    id: "00000000-0000-4000-8000-0000000000d3",
    owner: "brian",
    privateName: "the cabal",
    showMemberLabel: true,
    memberLabel: "Inner circle",
    members: ["amina", "zawadi"],
  },
  {
    id: "00000000-0000-4000-8000-0000000000d4",
    owner: "kahawacorner",
    privateName: "suppliers",
    showMemberLabel: false,
    memberLabel: null,
    members: ["shambafresh"],
  },
  // Amina's own "the cabal" (Spec 06 demo): a private circle with Brian, no member label.
  {
    id: "00000000-0000-4000-8000-0000000000d5",
    owner: "amina",
    privateName: "the cabal",
    showMemberLabel: false,
    memberLabel: null,
    members: ["brian"],
  },
];

/** Circle id by owner and private name, for the content and vouch tables below. */
export const CIRCLE_IDS = {
  aminaFamily: CIRCLES[0]!.id,
  aminaCloseFriends: CIRCLES[1]!.id,
  brianCabal: CIRCLES[2]!.id,
  kahawaSuppliers: CIRCLES[3]!.id,
  aminaCabal: CIRCLES[4]!.id,
} as const;

// ---------------------------------------------------------------------------------------------
// Demo images (Spec 06). Invented files in ./assets, uploaded by the seed to these buckets and paths.
// ---------------------------------------------------------------------------------------------

export interface CastAsset {
  readonly file: string;
  readonly bucket: "public-media" | "private-media";
  readonly path: string;
}

const AMINA_COVER = `${PROFILE_IDS.amina}/writing/breakfast-cover.webp`;
const AMINA_STATUS = `${PROFILE_IDS.amina}/status/coast-update.webp`;
const AMINA_PUBLIC_PHOTO = `${PROFILE_IDS.amina}/gallery/market-public.webp`;
const AMINA_CABAL_PHOTO = `${PROFILE_IDS.amina}/gallery/cabal-dinner.webp`;
const AMINA_MARKET_PHOTO = `${PROFILE_IDS.amina}/gallery/market-breakfast.webp`;

/**
 * Sample portraits for demo people: close crops of the landing page portraits, in assets/portraits/.
 * Wanjiru and Njoki have none: there are two women's portraits and four demo women.
 */
export const AVATARS: readonly { readonly profile: CastHandle; readonly file: string }[] = [
  { profile: "amina", file: "person-2.webp" },
  { profile: "zawadi", file: "person-4.webp" },
  { profile: "brian", file: "person-1.webp" },
  { profile: "otieno", file: "person-3.webp" },
];

export const ASSETS: readonly CastAsset[] = [
  { file: "breakfast-cover.webp", bucket: "public-media", path: AMINA_COVER },
  { file: "coast-update.webp", bucket: "private-media", path: AMINA_STATUS },
  { file: "market-public.webp", bucket: "private-media", path: AMINA_PUBLIC_PHOTO },
  { file: "market-breakfast.webp", bucket: "private-media", path: AMINA_MARKET_PHOTO },
  { file: "cabal-dinner.webp", bucket: "private-media", path: AMINA_CABAL_PHOTO },
];

// ---------------------------------------------------------------------------------------------
// Content items (Req 27.6)
// ---------------------------------------------------------------------------------------------

/**
 * Where the item's circles come from. "circle" links to a hand made circle by id; "all-followers" links
 * to the automatic all followers circle of the owner, which the seed looks up (it has no fixed id).
 */
export type CastItemCircle = { readonly circleId: string } | { readonly allFollowersOf: CastHandle };

export interface CastContentItem {
  readonly id: string;
  readonly owner: CastHandle;
  readonly contentType: "writing" | "gallery" | "status" | "story";
  readonly audience: Audience;
  /** Matches private.content_details_valid; image paths are object paths only, no files are uploaded. */
  readonly details: Readonly<Record<string, string>>;
  readonly circles: readonly CastItemCircle[];
  /**
   * Stories, and statuses with details.expires_in. Hours before the seed run that the item was created:
   * 0 for an active one (created_at = now(), so it always has its full time left), 30 for an expired story.
   */
  readonly createdHoursAgo?: number;
}

const GALLERY_PATH_BRIAN = `${PROFILE_IDS.brian}/gallery/team-offsite.jpg`;
const STORY_PATH_AMINA = `${PROFILE_IDS.amina}/story/sunday-lunch.jpg`;
const STORY_PATH_ZAWADI = `${PROFILE_IDS.zawadi}/story/old-town-sunrise.jpg`;
const STORY_PATH_KAHAWA = `${PROFILE_IDS.kahawacorner}/story/new-blend.jpg`;

export const CONTENT_ITEMS: readonly CastContentItem[] = [
  // One status per person, replaced by whatever the owner posts next (Wanjiru's is public)
  {
    id: "00000000-0000-4000-8000-0000000000e1",
    owner: "amina",
    contentType: "status",
    audience: "connections",
    details: {
      text: "Booking clients for December",
      place: "Mombasa",
      image_path: AMINA_STATUS,
      expires_in: "24h",
    },
    circles: [],
    createdHoursAgo: 0, // refreshed every run so the 24 hour Update stays live
  },
  {
    id: "00000000-0000-4000-8000-0000000000e2",
    owner: "brian",
    contentType: "status",
    audience: "connections",
    details: { text: "Raising a seed round" },
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000e3",
    owner: "zawadi",
    contentType: "status",
    audience: "connections",
    details: { text: "On a shoot in Lamu" },
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000e4",
    owner: "otieno",
    contentType: "status",
    audience: "connections",
    details: { text: "Available weekends" },
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000e5",
    owner: "wanjiru",
    contentType: "status",
    audience: "public",
    details: { text: "On leave" },
    circles: [],
  },
  // Public writing (always public)
  {
    id: "00000000-0000-4000-8000-0000000000e6",
    owner: "amina",
    contentType: "writing",
    audience: "public",
    details: {
      title: "Five Kenyan breakfasts under 300 calories",
      body:
        "Breakfast does not need to be heavy to be satisfying. Here are five Kenyan breakfasts that stay under 300 calories: " +
        "uji with a spoon of peanut butter, boiled arrow roots with kachumbari, a small mandazi with plain yoghurt, " +
        "sweet potato with a boiled egg, and a mukimo patty with greens.",
      cover_image_path: AMINA_COVER,
    },
    circles: [],
  },
  // Gallery: connections audience
  {
    id: "00000000-0000-4000-8000-0000000000e7",
    owner: "amina",
    contentType: "gallery",
    audience: "connections",
    details: { image_path: AMINA_MARKET_PHOTO, caption: "Saturday market haul" },
    circles: [],
  },
  // Gallery: public (what a stranger sees)
  {
    id: "00000000-0000-4000-8000-0000000000ec",
    owner: "amina",
    contentType: "gallery",
    audience: "public",
    details: { image_path: AMINA_PUBLIC_PHOTO, caption: "Market stalls on a sunny morning" },
    circles: [],
  },
  // Gallery: Amina's own "the cabal" (Brian is the only member)
  {
    id: "00000000-0000-4000-8000-0000000000ed",
    owner: "amina",
    contentType: "gallery",
    audience: "circles",
    details: { image_path: AMINA_CABAL_PHOTO, caption: "Dinner, you know who you are" },
    circles: [{ circleId: CIRCLE_IDS.aminaCabal }],
  },
  // Gallery: circle audience (the cabal)
  {
    id: "00000000-0000-4000-8000-0000000000e8",
    owner: "brian",
    contentType: "gallery",
    audience: "circles",
    details: { image_path: GALLERY_PATH_BRIAN, caption: "Team offsite, Naivasha" },
    circles: [{ circleId: CIRCLE_IDS.brianCabal }],
  },
  // Active story shared to family (Wanjiru sees the label "Fam")
  {
    id: "00000000-0000-4000-8000-0000000000e9",
    owner: "amina",
    contentType: "story",
    audience: "circles",
    details: { image_path: STORY_PATH_AMINA, text: "Sunday lunch with the family" },
    circles: [{ circleId: CIRCLE_IDS.aminaFamily }],
    createdHoursAgo: 0,
  },
  // Expired public story (created 30 hours ago, so past its 24 hour life)
  {
    id: "00000000-0000-4000-8000-0000000000ea",
    owner: "zawadi",
    contentType: "story",
    audience: "public",
    details: { image_path: STORY_PATH_ZAWADI, text: "Sunrise over Old Town" },
    circles: [],
    createdHoursAgo: 30,
  },
  // Business story for all followers (followers see "Shared with you")
  {
    id: "00000000-0000-4000-8000-0000000000eb",
    owner: "kahawacorner",
    contentType: "story",
    audience: "circles",
    details: { image_path: STORY_PATH_KAHAWA, text: "New house blend, in from today" },
    circles: [{ allFollowersOf: "kahawacorner" }],
    createdHoursAgo: 0,
  },
];

// ---------------------------------------------------------------------------------------------
// Vouches (Req 27.7). One per author and subject. After the seed, Amina has Search_Trust 2
// (Brian and Zawadi feature her publicly).
// ---------------------------------------------------------------------------------------------

export interface CastVouch {
  readonly id: string;
  readonly author: CastHandle;
  readonly subject: CastHandle;
  readonly body: string;
  readonly audience: Audience;
  /** The author's Top 8 position, or null when the vouch is not featured. */
  readonly top8Position: number | null;
  /** True when the subject hides it from their page. Set by a separate update after the upsert. */
  readonly hiddenBySubject: boolean;
  readonly circles: readonly CastItemCircle[];
}

export const VOUCHES: readonly CastVouch[] = [
  {
    id: "00000000-0000-4000-8000-0000000000f1",
    author: "brian",
    subject: "amina",
    body: "Amina rebuilt my eating habits during a very stressful year. Practical and kind.",
    audience: "public",
    top8Position: 1,
    hiddenBySubject: false,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f2",
    author: "zawadi",
    subject: "amina",
    body: "The meal plan Amina made for my shoot weeks changed how I work.",
    audience: "public",
    top8Position: 1,
    hiddenBySubject: false,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f3",
    author: "amina",
    subject: "brian",
    body: "Brian explains money clearly and never wastes your time.",
    audience: "connections",
    top8Position: 1,
    hiddenBySubject: false,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f4",
    author: "amina",
    subject: "zawadi",
    body: "Zawadi makes everyone look like themselves on a good day.",
    audience: "circles",
    top8Position: null,
    hiddenBySubject: false,
    circles: [{ circleId: CIRCLE_IDS.aminaCloseFriends }],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f5",
    author: "brian",
    subject: "zawadi",
    body: "Zawadi shot our launch in one afternoon and the photos still hold up.",
    audience: "public",
    top8Position: null,
    hiddenBySubject: false,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f6",
    author: "amina",
    subject: "kahawacorner",
    body: "The best flat white in Nairobi, and the wifi actually works.",
    audience: "public",
    top8Position: 2,
    hiddenBySubject: false,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f7",
    author: "wanjiru",
    subject: "amina",
    body: "Amina is the first person I call when I want honest advice about food.",
    audience: "connections",
    top8Position: null,
    hiddenBySubject: true,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f8",
    author: "otieno",
    subject: "brian",
    body: "Brian helped me price my solar heater jobs properly and I stopped losing money.",
    audience: "public",
    top8Position: null,
    hiddenBySubject: true,
    circles: [],
  },
  {
    id: "00000000-0000-4000-8000-0000000000f9",
    author: "kahawacorner",
    subject: "shambafresh",
    body: "Fresh produce at our door by six every morning, and never a short delivery.",
    audience: "public",
    top8Position: 1,
    hiddenBySubject: false,
    circles: [],
  },
];
