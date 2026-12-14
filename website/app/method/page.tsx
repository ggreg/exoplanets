import type { Metadata } from "next";
import MethodPage from "@/components/ui/MethodPage";

export const metadata: Metadata = { title: "Data & method", description: "Provenance of the TESS observations, the processing steps, the period search and the limitations." };

export default function Page() {
  return <MethodPage />;
}
