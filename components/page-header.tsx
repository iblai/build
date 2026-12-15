import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The house page header: title (and count) on the left, actions on the right, an optional toolbar row below (spec 006 R4). */
export function PageHeader({
  icon,
  title,
  count,
  description,
  actions,
  toolbar,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  count?: number | null;
  description?: ReactNode;
  actions?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
}) {
  return (
    <div data-slot="page-header" className={cn("shrink-0", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-5 pb-3 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {icon ? (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#00b0ef] to-[#0058cc] text-white [&_svg]:size-4">
              {icon}
            </span>
          ) : null}
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl leading-7 font-semibold text-gray-900">
              <span className="truncate">{title}</span>
              {typeof count === "number" ? (
                <span className="rounded-full bg-gray-100 px-2 py-px text-xs font-medium text-gray-600">{count}</span>
              ) : null}
            </h1>
            {description ? <p className="text-[13px] text-pretty text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {toolbar ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-2 md:px-8">{toolbar}</div>
      ) : null}
    </div>
  );
}
