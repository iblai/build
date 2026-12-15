"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { SearchX } from "lucide-react";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { Button, buttonVariants } from "@/components/ui/button";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { Workspace } from "@/components/project/workspace";
import { useOrgSettings, type OrgSettings } from "@/lib/iblai/metadata";
import { platformPath, resolveAppTenant } from "@/lib/iblai/tenant";
import { useDocumentTitle } from "@/lib/use-document-title";
import { PlatformError } from "@/lib/base/dm";
import { detailOf, getProject, readRecords, type ProjectDetail, type ProjectRow } from "@/lib/base/projects";
import { ensureBase, type PlatformSetup } from "@/lib/base/setup";
import { versionsOf, type Version } from "@/lib/base/versions";

type Loaded = { row: ProjectRow; detail: ProjectDetail | null; versions: Version[] };

/** The tab's title while no project shows; the workspace sets its project's own (LOOK-20). */
function Title({ children }: { children: string }) {
  useDocumentTitle(`${children} · Base`);
  return null;
}

/** One project: chat beside preview, read-only for another admin, none for a member (BUILD-12, BUILD-14). */
export default function ProjectPage() {
  return (
    <AdminOnly>
      <ProjectLoader />
    </AdminOnly>
  );
}

function ProjectLoader() {
  const t = useTranslations("Project");
  const projects = useTranslations("Projects");
  const errorText = useErrorText();
  const { projectId } = useParams<{ projectId: string }>();
  const id = Number(projectId);
  const org = resolveAppTenant();
  const me = useUsername() ?? "";
  const { settings, update, isLoading, loadError, refetch } = useOrgSettings<OrgSettings & PlatformSetup>();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<unknown>(null);
  const setup = useRef({ settings, update });
  setup.current = { settings, update };
  const ensured = useRef(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      // The agent gets Base's current instructions before this page sends it anything.
      const { settings: current, update: save } = setup.current;
      if (!ensured.current && current.builderAgentId) {
        await ensureBase({ org, admin: me, setup: current, save });
        ensured.current = true;
      }
      const row = await getProject(org, id);
      const records = await readRecords(org, row.owner_username, me);
      setLoaded({ row, detail: detailOf(records, id), versions: versionsOf(records, id) });
    } catch (err) {
      setError(err);
    }
  }, [org, id, me]);

  useEffect(() => {
    if (me && Number.isInteger(id) && !isLoading) void load();
  }, [me, id, isLoading, load]);

  const agentId = settings.builderAgentId ?? "";
  // Which agent is Base's decides whether a project is here at all, so a failed read of it is named first (NAV-07).
  const missing = !loadError && ((error instanceof PlatformError && error.kind === "notFound") || !Number.isInteger(id) || (!isLoading && !agentId));
  if (missing)
    return (
      <>
        <Title>{t("notFoundTitle")}</Title>
        <EmptyState
          icon={<SearchX />}
          title={t("notFound")}
          action={
            <Link href={platformPath("/projects")} className={buttonVariants({ variant: "outline", size: "sm" })}>
              {t("back")}
            </Link>
          }
          className="m-6"
        />
      </>
    );
  if (error || loadError)
    return (
      <EmptyState
        title={t("loadFailed")}
        description={errorText(loadError ?? error)}
        action={
          <Button variant="outline" onClick={() => void (loadError ? refetch() : load())}>
            {t("retry")}
          </Button>
        }
        className="m-6"
      />
    );
  if (!loaded || isLoading) return <LoadingScreen />;
  // A failure between the index and the detail leaves a project Base shows as such (data-model.md Project).
  if (!loaded.detail) return <EmptyState title={loaded.row.name} description={projects("halfMade")} className="m-6" />;
  return <Workspace key={id} org={org} me={me} agentId={agentId} row={loaded.row} detail={loaded.detail} versions={loaded.versions} />;
}
