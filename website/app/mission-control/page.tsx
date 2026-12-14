import type { Metadata } from "next";
import MissionControl from "@/components/mission-control/MissionControl";

export const metadata: Metadata = {
  title: "Mission Control",
  description: "Analyse the real TESS light curve of WASP-18: mark dips, run a BLS period search, fold, measure and build a report.",
};

export default function Page() {
  return <MissionControl />;
}
