import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Chapter1 from "@/components/lessons/Chapter1";
import Chapter2 from "@/components/lessons/Chapter2";
import Chapter3 from "@/components/lessons/Chapter3";
import Chapter4 from "@/components/lessons/Chapter4";
import Chapter5 from "@/components/lessons/Chapter5";
import Chapter6 from "@/components/lessons/Chapter6";
import Chapter7 from "@/components/lessons/Chapter7";
import { CHAPTERS } from "@/lib/chapters";

const COMPONENTS = [Chapter1, Chapter2, Chapter3, Chapter4, Chapter5, Chapter6, Chapter7];

export function generateStaticParams() {
  return CHAPTERS.map((c) => ({ n: String(c.n) }));
}

export async function generateMetadata({ params }: PageProps<"/chapter/[n]">): Promise<Metadata> {
  const { n } = await params;
  const ch = CHAPTERS[Number(n) - 1];
  return ch ? { title: `${ch.n}. ${ch.title}`, description: ch.question } : {};
}

export default async function ChapterPage({ params }: PageProps<"/chapter/[n]">) {
  const { n } = await params;
  const Chapter = COMPONENTS[Number(n) - 1];
  if (!Chapter) notFound();
  return <Chapter />;
}
