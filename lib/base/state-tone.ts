import type { ProjectState } from "./list";

export type Tone = "green" | "blue" | "red" | "amber" | "grey";

const TONES: Record<ProjectState, Tone> = {
  live: "green",
  ready: "green",
  building: "blue",
  preparing: "blue",
  failed: "red",
  behind: "amber",
  new: "grey",
  unfinished: "grey",
  unreadable: "red",
};

/** The colour a project's state is shown in (data-model.md StatePill). */
export const tone = (state: ProjectState): Tone => TONES[state];
