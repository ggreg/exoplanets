import type { Metadata } from "next";
import ConceptAtlas from "@/components/ui/ConceptAtlas";
import "./first-principles.css";

export const metadata: Metadata = {
  title: "From a dip to a world",
  description: "The concepts behind exoplanet discovery, traced from a transit dip back to geometry, measurement, probability and physical laws.",
};

export default function Page() {
  return <ConceptAtlas />;
}
