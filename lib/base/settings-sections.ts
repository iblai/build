/** Settings' sections, in their order; the SDK footer opens people, keys and domains (spec 005 R2). */
export const SECTIONS = ["platform", "limits", "agent", "audit"] as const;
export type Section = (typeof SECTIONS)[number];
