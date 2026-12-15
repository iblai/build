import type { Metadata } from "next";
import { ProjectsHome } from "../projects-home";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return <ProjectsHome />;
}
