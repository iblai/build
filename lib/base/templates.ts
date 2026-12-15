/**
 * The templates Base ships (data-model.md Template): briefs the agent builds from ibl.ai's base skills, each with
 * an icon, a category, subcategories and the roles it suits. Names, summaries and briefs are
 * catalog keys under `Templates.items.<id>`.
 */
import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  GraduationCap,
  LayoutDashboard,
  type LucideIcon,
  Rocket,
  ShoppingBag,
  UserRound,
  Wrench,
} from "lucide-react";

export const CATEGORIES = ["websites", "apps"] as const;
export type Category = (typeof CATEGORIES)[number];

export const SUBCATEGORIES = ["portfolio", "saas", "blog", "internal-tools", "dashboards", "ecommerce", "events", "education"] as const;
export type Subcategory = (typeof SUBCATEGORIES)[number];

export const ROLES = ["founder", "product", "designer", "engineer", "consultant", "marketing-sales", "operations", "other"] as const;
export type Role = (typeof ROLES)[number];

/** BRAND.md's colours a template cover may use (spec 005 R7). */
export const COVER_PALETTE = ["#00b0ef", "#0058cc", "#004499", "#0ea5e9", "#3b82f6", "#10b981", "#f59e0b"] as const;
type CoverColour = (typeof COVER_PALETTE)[number];

export type Template = {
  id: string;
  category: Category;
  subcategories: Subcategory[];
  roles: Role[];
  icon: LucideIcon;
  /** The cover's gradient, from and to (data-model.md TemplateCover). */
  cover: [CoverColour, CoverColour];
};

export const TEMPLATES: Template[] = [
  { id: "portfolio", category: "websites", subcategories: ["portfolio"], roles: ["designer", "engineer", "consultant"], icon: UserRound, cover: ["#0ea5e9", "#0058cc"] },
  { id: "saas-landing", category: "websites", subcategories: ["saas"], roles: ["founder", "product", "marketing-sales"], icon: Rocket, cover: ["#00b0ef", "#3b82f6"] },
  { id: "blog", category: "websites", subcategories: ["blog"], roles: ["marketing-sales", "consultant", "founder"], icon: BookOpen, cover: ["#3b82f6", "#004499"] },
  { id: "request-tracker", category: "apps", subcategories: ["internal-tools"], roles: ["operations", "engineer", "product"], icon: Wrench, cover: ["#10b981", "#0ea5e9"] },
  { id: "metrics-dashboard", category: "apps", subcategories: ["dashboards"], roles: ["product", "operations", "founder"], icon: LayoutDashboard, cover: ["#0058cc", "#004499"] },
  { id: "shop", category: "websites", subcategories: ["ecommerce"], roles: ["founder", "marketing-sales"], icon: ShoppingBag, cover: ["#f59e0b", "#0ea5e9"] },
  { id: "event-page", category: "websites", subcategories: ["events"], roles: ["marketing-sales", "operations"], icon: CalendarDays, cover: ["#00b0ef", "#10b981"] },
  { id: "course-site", category: "websites", subcategories: ["education"], roles: ["consultant", "other"], icon: GraduationCap, cover: ["#10b981", "#0058cc"] },
  { id: "sales-pipeline", category: "apps", subcategories: ["internal-tools", "dashboards"], roles: ["marketing-sales", "founder"], icon: ChartColumn, cover: ["#3b82f6", "#00b0ef"] },
];

export type TemplateFilter = { query: string; category: Category | null; subcategories: Subcategory[] };

/**
 * The templates that match: the query in the name or summary (as `text` gives them), the
 * category, and any one of the picked subcategories.
 */
export function filterTemplates(templates: Template[], filter: TemplateFilter, text: (t: Template) => string): Template[] {
  const query = filter.query.trim().toLowerCase();
  return templates.filter(
    (t) =>
      (!filter.category || t.category === filter.category) &&
      (!filter.subcategories.length || t.subcategories.some((s) => filter.subcategories.includes(s))) &&
      (!query || text(t).toLowerCase().includes(query)),
  );
}

/** The templates for `role` first, each group in its shipped order (ONB-08). */
export function forRole(templates: Template[], role: Role | undefined | null): Template[] {
  if (!role) return templates;
  return [...templates.filter((t) => t.roles.includes(role)), ...templates.filter((t) => !t.roles.includes(role))];
}
