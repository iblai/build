"use client";

import { Glow } from "@/components/glow";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUsername } from "@iblai/iblai-js/web-utils";
import { useGetUserMetadataQuery } from "@iblai/iblai-js/data-layer";
import { DescriptionBox } from "@/components/landing/description-box";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { TemplateCard } from "@/components/home/template-card";
import { ProjectRow, ROWS } from "@/components/projects/project-row";
import { useProjectList } from "@/lib/base/use-project-list";
import { useUserSettings } from "@/lib/iblai/metadata";
import { platformPath } from "@/lib/iblai/tenant";
import { useStartProject } from "@/lib/base/start-project";
import { firstName } from "@/lib/base/onboarding";
import { forRole, TEMPLATES, type Role, type Template } from "@/lib/base/templates";

/** Home: the greeting, the description box, recent projects and a row of templates (FR-001, TPL-01, spec 006 DENSE-07). */
export function Home() {
  const t = useTranslations("Home");
  const username = useUsername() ?? "";
  const { data, isLoading } = useGetUserMetadataQuery({ params: { username } }, { skip: !username });
  const name = firstName((data as { name?: unknown } | undefined)?.name);
  return (
    <div className="relative isolate flex w-full flex-1 flex-col">
      <Glow />
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 pt-[8vh] pb-10 md:px-6">
        {!username || isLoading ? (
          <Skeleton className="mx-auto h-9 w-72 max-w-full" />
        ) : (
          <h1 className="base-rise text-center text-3xl font-semibold tracking-tight text-balance text-gray-900 md:text-4xl">
            {name ? t("greeting", { name }) : t("greetingNoName")}
          </h1>
        )}
        <AdminOnly>
          <Start />
        </AdminOnly>
      </div>
    </div>
  );
}

function Start() {
  const t = useTranslations("Home");
  const errorText = useErrorText();
  const { start, busy, status, error, note } = useStartProject();
  const { settings } = useUserSettings();
  const box = useRef<HTMLDivElement>(null);

  // New project, from anywhere: the box focused (NAV-04).
  const fresh = useSearchParams().get("new") === "1";
  useEffect(() => {
    if (fresh) box.current?.querySelector("textarea")?.focus();
  }, [fresh]);

  const tt = useTranslations("Templates");
  const pick = (template: Template) => void start(tt(`items.${template.id}.brief`), tt(`items.${template.id}.name`));
  const shown = forRole(TEMPLATES, settings.role as Role | undefined).slice(0, 4);

  return (
    <>
      <div ref={box} className="base-rise">
        <DescriptionBox onStart={(text) => void start(text)} busy={busy} status={status} error={error ? errorText(error) : undefined} note={note} />
      </div>
      <Recent />
      <section aria-labelledby="home-templates" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 id="home-templates" className="text-sm font-medium text-gray-900">
            {t("templatesTitle")}
          </h2>
          <Link href={platformPath("/templates")} className="text-sm text-[#0058cc] hover:underline">
            {t("browseAll")}
          </Link>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
          {shown.map((template) => (
            <li key={template.id}>
              <TemplateCard template={template} disabled={busy} onPick={pick} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The builder's five latest projects, as Projects lists them; nothing before the first (DENSE-07), a failed read named (HOME-05). */
function Recent() {
  const t = useTranslations("Home");
  const projects = useTranslations("Projects");
  const errorText = useErrorText();
  const { summaries, error, reload } = useProjectList("mine");
  const recent = summaries?.slice(0, 5);
  if (!recent?.length && !error) return null;
  return (
    <section aria-labelledby="home-recent" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-recent" className="text-sm font-medium text-gray-900">
          {t("recent")}
        </h2>
        <Link href={platformPath("/projects")} className="text-sm text-[#0058cc] hover:underline">
          {t("allProjects")}
        </Link>
      </div>
      {recent?.length ? (
        <ul className={ROWS}>
          {recent.map((summary) => (
            <li key={summary.row.id}>
              <ProjectRow summary={summary} />
            </li>
          ))}
        </ul>
      ) : (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
          <span>
            {projects("loadFailed")} {errorText(error)}
          </span>
          <Button variant="outline" size="sm" onClick={reload}>
            {projects("retry")}
          </Button>
        </div>
      )}
    </section>
  );
}
