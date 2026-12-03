import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";

// The root layout's title template reaches only the segments below it.
export const metadata: Metadata = { title: { absolute: "Describe an app · Base" } };

/** base.iblai.me: public, under its own title (START-01). */
export default function LandingPage() {
  return <Landing />;
}
