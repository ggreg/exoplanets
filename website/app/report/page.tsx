import type { Metadata } from "next";
import ReportView from "@/components/report/ReportView";

export const metadata: Metadata = {
  title: "Research Report",
  description: "Your personalised research report: data, method, results, comparison with published values, and limitations. Export as PDF or JSON.",
};

export default function ReportPage() {
  return <ReportView />;
}
