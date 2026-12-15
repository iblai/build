"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FolderOpen, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ProjectList } from "@/components/projects/project-list";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { SearchDialog } from "@/components/projects/search-dialog";
import { isTenantAdmin, platformPath } from "@/lib/iblai/tenant";
import { useProjectList, type Owner } from "@/lib/base/use-project-list";

/** The platform's projects, the builder's own and those others started (FR-007, FR-021). */
export function ProjectsHome() {
  const t = useTranslations("Projects");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        icon={<FolderOpen />}
        title={t("title")}
        description={t("description")}
        actions={
          isTenantAdmin() ? (
            <Link href={`${platformPath()}?new=1`} className={buttonVariants({ size: "sm", className: "base-button" })}>
              <Plus aria-hidden />
              {t("newProject")}
            </Link>
          ) : undefined
        }
      />
      <div className="flex w-full flex-1 flex-col gap-3 px-4 pt-1 pb-6 md:px-8">
        <AdminOnly>
          <Projects />
        </AdminOnly>
      </div>
    </div>
  );
}

function Projects() {
  const t = useTranslations("Projects");
  const errorText = useErrorText();
  const [owner, setOwner] = useState<Owner>("mine");
  const list = useProjectList(owner, { othersHint: true });
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <fieldset className="flex gap-1 rounded-lg bg-gray-100 p-0.5">
          <legend className="sr-only">{t("owner")}</legend>
          {(["mine", "shared"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={owner === value}
              onClick={() => setOwner(value)}
              className="rounded-md px-3 py-1 text-[13px] text-gray-600 aria-pressed:bg-white aria-pressed:text-gray-900 aria-pressed:shadow-sm"
            >
              {t(value)}
            </button>
          ))}
        </fieldset>
        <Button variant="outline" size="sm" onClick={() => setSearchOpen(true)} className="text-gray-600">
          <Search aria-hidden />
          {t("search")}
        </Button>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <ProjectList
        summaries={list.summaries}
        owner={owner}
        othersExist={list.othersExist}
        onShowShared={() => setOwner("shared")}
        more={list.more}
        loadingMore={list.loadingMore}
        error={list.error ? errorText(list.error) : null}
        onRetry={list.reload}
        onMore={() => void list.loadMore()}
      />
    </>
  );
}
