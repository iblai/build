"use client";

import { Busy } from "@/components/busy";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { LayoutTemplate, SearchX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { AdminOnly } from "@/components/platform/admin-only";
import { useErrorText } from "@/components/platform/use-error-text";
import { TemplateCard } from "@/components/home/template-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStartProject } from "@/lib/base/start-project";
import { useUserSettings } from "@/lib/iblai/metadata";
import {
  CATEGORIES,
  filterTemplates,
  forRole,
  SUBCATEGORIES,
  TEMPLATES,
  type Category,
  type Role,
  type Subcategory,
  type Template,
} from "@/lib/base/templates";

const chip =
  "rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 aria-pressed:border-[#0058cc] aria-pressed:bg-[#eef6fc] aria-pressed:text-[#0058cc]";

/** The Templates page: search, Websites or Apps, subcategories and the count (TPL-02, TPL-06). */
export function TemplateGallery() {
  const t = useTranslations("Templates");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader icon={<LayoutTemplate />} title={t("title")} description={t("description")} />
      <div className="flex w-full flex-1 flex-col gap-4 px-4 pt-1 pb-6 md:px-8">
        <AdminOnly>
          <Gallery />
        </AdminOnly>
      </div>
    </div>
  );
}

function Gallery() {
  const t = useTranslations("Templates");
  const errorText = useErrorText();
  const { start, busy, status, error } = useStartProject();
  const { settings } = useUserSettings();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);

  const text = (tpl: Template) => `${t(`items.${tpl.id}.name`)} ${t(`items.${tpl.id}.summary`)}`;
  const shown = filterTemplates(forRole(TEMPLATES, settings.role as Role | undefined), { query, category, subcategories }, text);
  const clear = () => {
    setQuery("");
    setCategory(null);
    setSubcategories([]);
  };
  const toggle = (s: Subcategory) => setSubcategories((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  return (
    <>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
        <Input type="search" aria-label={t("search")} placeholder={t("search")} value={query} onChange={(e) => setQuery(e.target.value)} className="md:w-52" />
        {/* At 412 px the filters fold into one control (TPL-06). */}
        <details className="group md:hidden">
          <summary className="cursor-pointer text-sm text-gray-700">{t("filters")}</summary>
          <Filters category={category} setCategory={setCategory} subcategories={subcategories} toggle={toggle} />
        </details>
        <div className="hidden min-w-0 flex-1 md:block">
          <Filters category={category} setCategory={setCategory} subcategories={subcategories} toggle={toggle} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground" aria-live="polite">
        {t("count", { count: shown.length })}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-gray-700">
          {errorText(error)}
        </p>
      ) : busy ? (
        <Busy label={status} />
      ) : null}
      {shown.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((tpl) => (
            <li key={tpl.id}>
              <TemplateCard template={tpl} disabled={busy} onPick={(p) => void start(t(`items.${p.id}.brief`), t(`items.${p.id}.name`))} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<SearchX />}
          title={t("none")}
          action={
            <Button variant="outline" size="sm" onClick={clear}>
              {t("clear")}
            </Button>
          }
        />
      )}
    </>
  );
}

function Filters({
  category,
  setCategory,
  subcategories,
  toggle,
}: {
  category: Category | null;
  setCategory: (c: Category | null) => void;
  subcategories: Subcategory[];
  toggle: (s: Subcategory) => void;
}) {
  const t = useTranslations("Templates");
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 md:mt-0 md:flex-nowrap">
      <fieldset className="flex min-w-0 shrink-0 flex-wrap gap-1.5 md:border-r md:border-gray-200 md:pr-2">
        <legend className="sr-only">{t("category")}</legend>
        {([null, ...CATEGORIES] as const).map((c) => (
          <button key={c ?? "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip}>
            {c ? t(c) : t("all")}
          </button>
        ))}
      </fieldset>
      <fieldset className="flex min-w-0 flex-wrap gap-1.5">
        <legend className="sr-only">{t("filters")}</legend>
        {SUBCATEGORIES.map((s) => (
          <button key={s} type="button" aria-pressed={subcategories.includes(s)} onClick={() => toggle(s)} className={chip}>
            {t(`subcategories.${s}`)}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
