import katex from "katex";

/** KaTeX equation rendered to HTML + MathML (screen readers read the MathML). */
export default function Equation({ tex, block = false, label }: { tex: string; block?: boolean; label?: string }) {
  const html = katex.renderToString(tex, { displayMode: block, throwOnError: false, output: "htmlAndMathml" });
  if (block) {
    return (
      <div className="panel my-6 px-5 py-5 text-center" role="math" aria-label={label}>
        <div dangerouslySetInnerHTML={{ __html: html }} />
        {label && <p className="mt-3 text-sm text-paper-mute">{label}</p>}
      </div>
    );
  }
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
