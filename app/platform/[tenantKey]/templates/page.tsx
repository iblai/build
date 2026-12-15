import type { Metadata } from "next";
import { TemplateGallery } from "@/components/home/template-gallery";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesPage() {
  return <TemplateGallery />;
}
