import type { ReactNode } from "react";

export type FigureKind = "real" | "illustration" | "simulated" | "photo";

const KIND_LABEL: Record<FigureKind, string> = {
  real: "Real observations",
  illustration: "Illustration · not data",
  simulated: "Simulated measurement",
  photo: "Photograph",
};

/**
 * Frame for every visual on the site. The badge says what the reader is looking at:
 * real telescope data, an explanatory illustration, or a simulated measurement.
 */
export default function Figure({
  kind,
  title,
  caption,
  children,
  wide = false,
  id,
}: {
  kind: FigureKind;
  title?: string;
  caption?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  id?: string;
}) {
  return (
    <figure id={id} className={`panel print-avoid my-8 overflow-hidden ${wide ? "lg:-mx-16 xl:-mx-28" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-3 sm:px-5">
        {title ? <h4 className="font-display text-lg text-paper">{title}</h4> : <span />}
        <span className={`badge badge-${kind}`}>{KIND_LABEL[kind]}</span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
      {caption && <figcaption className="border-t border-line-soft px-4 py-3 text-sm leading-relaxed text-paper-mute sm:px-5">{caption}</figcaption>}
    </figure>
  );
}
