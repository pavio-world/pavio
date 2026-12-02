export const CITIES = [
  "Nairobi",
  "Mombasa",
  "Kisumu",
  "Nakuru",
  "Eldoret",
  "Thika",
  "Malindi",
  "Kisii",
  "Nyeri",
  "Machakos",
] as const;

export type City = (typeof CITIES)[number];
