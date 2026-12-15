import { cn } from "@/lib/utils";

/** A shimmer standing in for content that is coming (spec 003 LOOK-01). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden className={cn("base-shimmer rounded-md bg-gray-200/70", className)} {...props} />;
}

export { Skeleton };
