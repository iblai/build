"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { errorKind } from "@/lib/base/dm";
import { MachineUnavailable, SkillsUnreachable } from "@/lib/base/setup";

/** Any failure in Base's words (FR-027): the platform's refusals by kind, and Base's own. */
export function useErrorText() {
  const errors = useTranslations("Errors");
  const setup = useTranslations("Setup");
  return useCallback(
    (error: unknown) => {
      if (error instanceof MachineUnavailable) return setup("unavailable");
      if (error instanceof SkillsUnreachable) return setup("skillsUnreachable");
      return errors(errorKind(error));
    },
    [errors, setup],
  );
}
