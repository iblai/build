/**
 * Onboarding answers (data-model.md Onboarding answers): role, company size and whether it is
 * done in the user's platform metadata; the name in the account.
 */
import { ROLES, type Role } from "./templates";

export { ROLES };
export const SIZES = ["solo", "2-9", "10-99", "100-999", "1000+"] as const;
export type CompanySize = (typeof SIZES)[number];

/** The account's name limit, checked before it is sent (ONB-05). */
export const NAME_MAX = 255;

export type OnboardingAnswers = { onboardingDone?: boolean; role?: Role; companySize?: CompanySize };

/** The name's problem, or null: empty, or longer than the account takes. */
export function nameProblem(name: string): "empty" | "tooLong" | null {
  const trimmed = name.trim();
  if (!trimmed) return "empty";
  if (Array.from(trimmed).length > NAME_MAX) return "tooLong";
  return null;
}

/** Whether to ask: only once the user's metadata has loaded, and never after done (ONB-02, ONB-03). */
export const shouldAsk = (loaded: boolean, answers: OnboardingAnswers) => loaded && answers.onboardingDone !== true;

/** The first word of the account's name, or none: never a username or an email (HOME-02, ONB-04). */
export const firstName = (name: unknown) => (typeof name === "string" ? (name.trim().split(/\s+/)[0] ?? "") : "");
