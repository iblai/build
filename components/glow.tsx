import type { CSSProperties } from "react";

// Eased stops and a faint grain keep the falloff from banding into rings (spec 005 R5).
const FALLOFF =
  "radial-gradient(closest-side, rgba(0,176,239,0.30) 0%, rgba(0,160,234,0.27) 10%, rgba(0,136,224,0.22) 22%, rgba(0,112,214,0.165) 35%, rgba(0,96,208,0.11) 49%, rgba(0,88,204,0.065) 63%, rgba(0,88,204,0.03) 77%, rgba(0,88,204,0.01) 89%, transparent 100%)";
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
const grain: CSSProperties = { backgroundImage: GRAIN, maskImage: "radial-gradient(closest-side, black 60%, transparent)" };

/** A soft glow from ibl.ai's gradient behind a prompt (spec 003 LOOK-06; spec 006 DENSE-09). */
export function Glow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] overflow-hidden">
      <div className="base-glow absolute top-[-180px] left-1/2 h-[560px] w-[min(1000px,150vw)] -translate-x-1/2" style={{ backgroundImage: FALLOFF }} />
      <div className="absolute top-[-180px] left-1/2 h-[560px] w-[min(1000px,150vw)] -translate-x-1/2 opacity-[0.1]" style={grain} />
    </div>
  );
}
