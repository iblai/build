"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { DescriptionBox } from "@/components/landing/description-box";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { readAppNamespace, useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { platformPath, resolveAppTenant } from "@/lib/iblai/tenant";
import { createProject, listProjects, readRecords, type ProjectDetail, type ProjectRow } from "@/lib/base/projects";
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

  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [firstRequest, setFirstRequest] = useState(true);
  const [step, setStep] = useState<SetupStep | "project" | null>(null);
  const [startError, setStartError] = useState<unknown>(null);

  const load = useCallback(async () => {
    if (!org || !me) return;
    setLoadError(null);
    try {
      const [page, records] = await Promise.all([
        agentId ? listProjects(org, agentId) : Promise.resolve({ rows: [], count: 0, more: false }),
        readRecords(org, me, me),
      ]);
      setRows(page.rows);
      // BUILD-06: until this builder has sent a request on this platform.
      setFirstRequest(!Object.entries(records).some(([key, value]) => key.startsWith("base:project:") && (value as ProjectDetail | null)?.request));
    } catch (error) {
      setLoadError(error);
    }
  }, [org, me, agentId]);

  useEffect(() => {
    if (!isLoading) void load();
  }, [isLoading, load]);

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
      const taken = (rows ?? []).filter((row) => row.owner_username === me).map((row) => row.name);
      const { row } = await createProject(org, me, builder, description, taken);
      router.push(platformPath(`/projects/${row.id}`));
    } catch (error) {
      setStartError(error);
      setStep(null);
    }
  };

  return (
    <>
      <DescriptionBox
        onStart={start}
        busy={step !== null}
        status={step === "agent" ? setupText("agent") : step === "machine" ? setupText("machine") : t("starting")}
        error={startError ? errorText(startError) : undefined}
        note={firstRequest ? t("credits") : undefined}
      />
      <section aria-labelledby="projects-list" className="flex flex-col gap-3">
        <h2 id="projects-list" className="text-sm font-medium text-gray-900">
          {t("listTitle")}
        </h2>
        {loadError ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
            <span>
              {t("loadFailed")} {errorText(loadError)}
            </span>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              {t("retry")}
            </Button>
          </div>
        ) : rows === null ? null : rows.length === 0 ? (
          <EmptyState title={t("noneTitle")} description={t("noneDescription")} className="py-10" />
        ) : (
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-[var(--border-color,#e5e7eb)] bg-white">
            {rows.map((row) => (
              <li key={row.id}>
                <Link href={platformPath(`/projects/${row.id}`)} className="flex flex-col gap-0.5 px-4 py-3 hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none">
                  <span className="truncate text-sm font-medium text-gray-900">{row.name}</span>
                  <span className="text-xs text-muted-foreground">{t("startedBy", { owner: row.owner_username })}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
