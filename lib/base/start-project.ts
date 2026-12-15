"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { readAppNamespace, useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { platformPath, resolveAppTenant } from "@/lib/iblai/tenant";
import { takeDraft } from "./draft";
import { createProject, readRecords, type ProjectDetail } from "./projects";
import { ensureBase, type PlatformSetup, type SetupStep } from "./setup";

type Settings = OrgSettings & PlatformSetup;

/**
 * Starting a project from a description (spec 001 BUILD-01): Base set up on the platform, the
 * project created, its page opened. Home, the Projects page and templates start projects this way,
 * a template's under the template's name (TPL-07).
 */
export function useStartProject() {
  const t = useTranslations("Projects");
  const setupText = useTranslations("Setup");
  const router = useRouter();
  const org = resolveAppTenant();
  const me = useUsername() ?? "";
  const { settings, update, isLoading, refetch } = useOrgSettings<Settings>();
  const [step, setStep] = useState<SetupStep | "project" | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [firstRequest, setFirstRequest] = useState(false);

  // BUILD-06: until this builder has sent a request on this platform.
  useEffect(() => {
    if (!org || !me) return;
    readRecords(org, me, me)
      .then((records) =>
        setFirstRequest(!Object.entries(records).some(([key, value]) => key.startsWith("base:project:") && (value as ProjectDetail | null)?.request)),
      )
      .catch(() => setFirstRequest(false));
  }, [org, me]);

  const start = useCallback(
    async (description: string, named?: string) => {
      setError(null);
      try {
        // The platform's setup as it is now, not as this page first rendered it.
        const latest = (await refetch().unwrap()) as { metadata?: unknown };
        const builder = await ensureBase({
          org,
          admin: me,
          setup: readAppNamespace(latest.metadata) as PlatformSetup,
          save: (patch) => update(patch),
          onStep: setStep,
        });
        setStep("project");
        const { row } = await createProject(org, me, builder, description, named);
        router.push(platformPath(`/projects/${row.id}`));
      } catch (failure) {
        setError(failure);
        setStep(null);
      }
    },
    [org, me, refetch, update, router],
  );

  // From base.iblai.me: the description typed before sign-in starts its project here (START-02).
  const fromLanding = useSearchParams().get("start") === "1";
  const started = useRef(false);
  useEffect(() => {
    if (!fromLanding || isLoading || !me || started.current) return;
    started.current = true;
    const text = takeDraft();
    router.replace(platformPath());
    if (text) void start(text);
  }, [fromLanding, isLoading, me, router, start]);

  return {
    start,
    busy: step !== null,
    status: step === "agent" ? setupText("agent") : step === "machine" ? setupText("machine") : t("starting"),
    error,
    note: firstRequest ? t("credits") : undefined,
    agentId: settings.builderAgentId ?? "",
    settingsLoading: isLoading,
    org,
    me,
  };
}
