export function shouldRecordStoryView(args: {
  viewer: { kind: "signed_out" } | { kind: "onboarded"; actingId: string; managedIds: readonly string[] };
  ownerId: string;
  isPreview: boolean;
  isPrefetch: boolean;
}): { viewerId: string } | null {
  if (args.isPreview || args.isPrefetch || args.viewer.kind !== "onboarded") return null;
  if (args.viewer.managedIds.includes(args.ownerId)) return null; // owner or any managed profile that owns it
  return { viewerId: args.viewer.actingId };
}
