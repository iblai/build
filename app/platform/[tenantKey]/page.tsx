"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ProjectList } from "@/components/projects/project-list";
import { DescriptionBox } from "@/components/landing/description-box";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { readAppNamespace, useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { platformPath, resolveAppTenant } from "@/lib/iblai/tenant";
import { listSummaries, type ProjectSummary } from "@/lib/base/list";
import { takeDraft } from "@/lib/base/draft";
import { createProject, readRecords, type ProjectDetail } from "@/lib/base/projects";
import { ensureBase, type PlatformSetup, type SetupStep } from "@/lib/base/setup";

type Settings = OrgSettings & PlatformSetup;

/** The platform's projects and the box that starts a new one (FR-001, FR-021). */
export default function ProjectsPage() {
  const t = useTranslations("Projects");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={<FolderOpen />} title={t("title")} />
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 md:px-6">
        <AdminOnly>
          <Projects />
        </AdminOnly>
      </div>
    </div>
  );
}

function Projects() {
  const t = useTranslations("Projects");
  const setupText = useTranslations("Setup");
  const errorText = useErrorText();
  const router = useRouter();
  const org = resolveAppTenant();
  const me = useUsername() ?? "";
  const { settings, update, isLoading, refetch } = useOrgSettings<Settings>();
  const agentId = settings.builderAgentId ?? "";

  const [summaries, setSummaries] = useState<ProjectSummary[] | null>(null);
  const [page, setPage] = useState({ more: false, next: 0 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [firstRequest, setFirstRequest] = useState(true);
  const [step, setStep] = useState<SetupStep | "project" | null>(null);
  const [startError, setStartError] = useState<unknown>(null);

  const load = useCallback(async () => {
    if (!org || !me) return;
    setLoadError(null);
    try {
      const [listed, records] = await Promise.all([
        agentId ? listSummaries(org, me, agentId) : Promise.resolve({ summaries: [], more: false, next: 0 }),
        readRecords(org, me, me),
      ]);
      setSummaries(listed.summaries);
      setPage({ more: listed.more, next: listed.next });
      // BUILD-06: until this builder has sent a request on this platform.
      setFirstRequest(!Object.entries(records).some(([key, value]) => key.startsWith("base:project:") && (value as ProjectDetail | null)?.request));
    } catch (error) {
      setLoadError(error);
    }
  }, [org, me, agentId]);

  const more = async () => {
    setLoadingMore(true);
    setLoadError(null);
    try {
      const listed = await listSummaries(org, me, agentId, page.next);
      setSummaries((current) => [...(current ?? []), ...listed.summaries]);
      setPage({ more: listed.more, next: listed.next });
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!isLoading) void load();
  }, [isLoading, load]);

  // From base.iblai.me: the description typed before sign-in starts its project here (START-02).
  const fromLanding = useSearchParams().get("start") === "1";
  const started = useRef(false);
  useEffect(() => {
    if (!fromLanding || isLoading || !me || started.current) return;
    started.current = true;
    const text = takeDraft();
    router.replace(platformPath());
    if (text) void start(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromLanding, isLoading, me]);

  const start = async (description: string) => {
    setStartError(null);
    try {
      // The platform's setup as it is now, not as this page first rendered it: before the
      // read lands, or after another admin set Base up, `settings` would set it up again.
      const latest = (await refetch().unwrap()) as { metadata?: unknown };
      const builder = await ensureBase({
        org,
        admin: me,
        setup: readAppNamespace(latest.metadata) as PlatformSetup,
        save: (patch) => update(patch),
        onStep: setStep,
      });
      setStep("project");
      const taken = (summaries ?? []).filter((s) => s.row.owner_username === me).map((s) => s.row.name);
      const { row } = await createProject(org, me, builder, description, taken);
      router.push(platformPath(`/projects/${row.id}`));
    } catch (error) {
      setStartError(error);
      setStep(null);
    }
  };

  return (
    <>
      <ProjectList
        summaries={summaries}
        more={page.more}
        loadingMore={loadingMore}
        error={loadError ? errorText(loadError) : null}
        onRetry={() => void load()}
        onMore={() => void more()}
      />
      <DescriptionBox
        onStart={start}
        busy={step !== null}
        status={step === "agent" ? setupText("agent") : step === "machine" ? setupText("machine") : t("starting")}
        error={startError ? errorText(startError) : undefined}
        note={firstRequest ? t("credits") : undefined}
      />
    </>
  );
}
