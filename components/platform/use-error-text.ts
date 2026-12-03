"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { errorKind } from "@/lib/base/dm";
import { MachineUnavailable } from "@/lib/base/setup";
import { StarterProblem } from "@/lib/base/upload";

/** Any failure in Base's words (FR-027): the platform's refusals by kind, and Base's own. */
export function useErrorText() {
  const errors = useTranslations("Errors");
  const setup = useTranslations("Setup");
  const project = useTranslations("Project");
  return useCallback(
    (error: unknown) => {
      if (error instanceof MachineUnavailable) return setup("unavailable");
      if (error instanceof StarterProblem) return project(`starter.${error.reason}`);
      return errors(errorKind(error));
    },
    [errors, setup, project],
  );
}
