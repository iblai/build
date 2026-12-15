/**
 * A description typed before sign-in (research.md R-A3): one `sessionStorage` key, which survives
 * the same-tab sign-in round trip the SDK clears `localStorage` for, kept out of URLs and logs.
 */
const KEY = "base:draft";

/** Keeps `text` for after sign-in in this tab. */
export const saveDraft = (text: string) => sessionStorage.setItem(KEY, text);

/** Whether a description is kept, without taking it. */
export const hasDraft = () => sessionStorage.getItem(KEY) !== null;

/** The kept description, left in place, or "". */
export const keptDraft = () => sessionStorage.getItem(KEY) ?? "";

/** The kept description, removed as it is read: it starts one project at most. */
export function takeDraft(): string | null {
  const text = sessionStorage.getItem(KEY);
  if (text !== null) sessionStorage.removeItem(KEY);
  return text;
}
