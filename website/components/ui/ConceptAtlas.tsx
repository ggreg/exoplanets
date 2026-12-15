"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BRANCHES, CONCEPTS as N, ROUTE, SOURCES, TYPE_LABELS, type Concept } from "@/lib/concepts";

const HASH = "#concept=";
const isBranch = (id: string) => BRANCHES.some((b) => b[0] === id);

function isDescendant(root: string, id: string, seen = new Set<string>()): boolean {
  if (root === id) return true;
  if (seen.has(root)) return false;
  seen.add(root);
  return N[root].deps.some((d) => isDescendant(d, id, seen));
}

/** The branch a concept should be shown in, keeping the current one when it already contains it. */
function branchFor(id: string, current: string): string {
  const b = isBranch(id) ? id : current;
  return isDescendant(b, id) ? b : id;
}

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

function Label({ n }: { n: Concept }) {
  return (
    <>
      <span className="node-name">{n.title}</span>
      <span className={`node-type ${n.type}`}>{TYPE_LABELS[n.type]}</span>
    </>
  );
}

function TreeNode({ id, depth, selected, onSelect }: { id: string; depth: number; selected: string; onSelect: (id: string) => void }) {
  const n = N[id];
  const cls = selected === id ? "selected" : undefined;
  if (!n.deps.length) {
    return (
      <li>
        <button type="button" className={`leaf ${cls ?? ""}`} data-concept={id} onClick={() => onSelect(id)}>
          <Label n={n} />
        </button>
      </li>
    );
  }
  return (
    <li>
      <details className="node" open={depth < 1}>
        <summary className={cls} data-concept={id} onClick={() => onSelect(id)}>
          <Label n={n} />
        </summary>
        <ul>
          {n.deps.map((d) => (
            <TreeNode key={d} id={d} depth={depth + 1} selected={selected} onSelect={onSelect} />
          ))}
        </ul>
      </details>
    </li>
  );
}

function HeroFigure() {
  const [k, setK] = useState(0.1);
  const dip = k * k;
  const y = 228 + (dip / 0.08) * 56;
  return (
    <figure className="hero-figure">
      <svg viewBox="0 0 460 310" role="img" aria-labelledby="transit-title transit-desc">
        <title id="transit-title">A planet blocks a fraction of its star&apos;s light</title>
        <desc id="transit-desc">Illustrative uniform stellar disk and box-shaped brightness dip. Change the planet-to-star radius ratio to see the depth change. No observed telescope data is shown.</desc>
        <defs>
          <radialGradient id="fp-halo">
            <stop stopColor="#f3bf73" stopOpacity=".2" />
            <stop offset="1" stopColor="#f3bf73" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="230" cy="100" r="102" fill="url(#fp-halo)" />
        <path d="M55 100H405" stroke="#38435d" strokeDasharray="3 7" />
        <circle cx="230" cy="100" r="65" fill="#efc381" />
        <circle cx="247" cy="100" r={65 * k} fill="#11182b" stroke="#0b1020" />
        <text x="230" y="191" textAnchor="middle" fill="#c9c5ba" fontSize="14">A silhouette, not a photograph</text>
        <path d="M48 220V284H415" stroke="#44516c" fill="none" />
        <path d="M48 228H415" stroke="#29314b" strokeDasharray="3 5" />
        <text x="38" y="232" textAnchor="end" fill="#a0a5b9" fontSize="13">1.00</text>
        <text x="38" y="285" textAnchor="end" fill="#a0a5b9" fontSize="13">0.92</text>
        <path d={`M48 228H174V${y}H286V228H415`} fill="none" stroke="#77d9e7" strokeWidth="2.5" />
        <text x="231" y="306" textAnchor="middle" fill="#a0a5b9" fontSize="13">Time · relative brightness above</text>
        <text x="230" y="212" textAnchor="middle" fill="#77d9e7" fontSize="14">{(dip * 100).toFixed(2)}% dip</text>
      </svg>
      <label className="slider-label" htmlFor="fp-radius">
        Planet / star radius <output htmlFor="fp-radius">{k.toFixed(2)}</output>
      </label>
      <input
        id="fp-radius"
        type="range"
        min="0.04"
        max="0.25"
        step="0.01"
        value={k}
        onChange={(e) => setK(Number(e.target.value))}
        aria-valuetext={`Radius ratio ${k.toFixed(2)}, transit depth ${(dip * 100).toFixed(2)} percent`}
      />
      <figcaption>Illustration · box model · uniform stellar disk · depth ≈ radius ratio²</figcaption>
    </figure>
  );
}

function Detail({ id, onNavigate }: { id: string; onNavigate: (id: string) => void }) {
  const n = N[id];
  const parents = useMemo(() => Object.values(N).filter((p) => p.deps.includes(id)), [id]);
  const stop = n.type === "law" ? "An empirically tested physical postulate in the chosen model." : n.type === "input" ? "Evidence supplied by observation and measurement." : "A foundational definition or mathematical starting point for this map.";
  return (
    <article className="detail" id="detail" aria-label="Selected concept">
      <div className="detail-type">{TYPE_LABELS[n.type]}</div>
      <h3>{n.title}</h3>
      <p className="question">{n.question}</p>
      <p className="detail-copy">{n.text}</p>
      {n.equation && <div className="equation">{n.equation}</div>}
      {n.deps.length ? (
        <>
          <div className="detail-label">What this depends on</div>
          <div className="dependency-list">
            {n.deps.map((d) => (
              <button key={d} type="button" onClick={() => onNavigate(d)}>
                {N[d].title}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="detail-label">A stopping point</div>
          <p className="assumption-copy">{stop}</p>
        </>
      )}
      {n.assumptions && (
        <>
          <div className="detail-label">Keep the conditions visible</div>
          <p className="assumption-copy">{n.assumptions}</p>
        </>
      )}
      {n.exercise && (
        <>
          <div className="detail-label">Try this thought</div>
          <p className="try-copy">{n.exercise}</p>
        </>
      )}
      {n.source && (
        <a className="source-link" href={SOURCES[n.source][1]} target="_blank" rel="noopener noreferrer">
          {SOURCES[n.source][0]}
        </a>
      )}
      {parents.length > 0 && (
        <div className="used-by">
          Used in:{" "}
          {parents.map((p, i) => (
            <span key={p.id}>
              <button type="button" onClick={() => onNavigate(p.id)}>
                {p.title}
              </button>
              {i < parents.length - 1 && " · "}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

export default function ConceptAtlas() {
  const [branch, setBranch] = useState("discovery");
  const [selected, setSelected] = useState("discovery");
  const [query, setQuery] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [reveal, setReveal] = useState<{ id: string; scroll: boolean } | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const atlasRef = useRef<HTMLElement>(null);

  // A link such as /first-principles/#concept=kepler opens that concept.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const [seenHash, setSeenHash] = useState("");
  if (hash !== seenHash) {
    setSeenHash(hash);
    const id = hash.startsWith(HASH) ? hash.slice(HASH.length) : "";
    if (N[id] && id !== selected) {
      setSelected(id);
      setBranch(branchFor(id, isBranch(id) ? id : "discovery"));
      setQuery("");
      setReveal({ id, scroll: false });
    }
  }

  const select = useCallback((id: string) => {
    setSelected(id);
    setSeenHash(HASH + id);
    setAnnouncement(`Selected ${N[id].title}. Details follow the concept map.`);
    // Record the concept in the address without involving the router: its patched replaceState
    // makes it restore the old hash when the hash is later changed by hand or by an in-page link.
    History.prototype.replaceState.call(window.history, window.history.state, "", HASH + id);
  }, []);

  const navigate = useCallback(
    (id: string) => {
      setBranch((b) => branchFor(id, b));
      setQuery("");
      select(id);
      setReveal({ id, scroll: true });
    },
    [select],
  );

  useEffect(() => {
    if (!reveal) return;
    let x: Element | null | undefined = hostRef.current?.querySelector(`[data-concept="${reveal.id}"]`);
    while (x && x !== hostRef.current) {
      if (x instanceof HTMLDetailsElement) x.open = true;
      x = x.parentElement;
    }
    if (reveal.scroll) atlasRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [reveal]);

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => (q ? Object.values(N).filter((n) => `${n.title} ${n.question} ${n.text}`.toLowerCase().includes(q)) : []), [q]);
  const setAll = (open: (i: number) => boolean) => hostRef.current?.querySelectorAll("details").forEach((d, i) => (d.open = open(i)));

  return (
    <div className="fp mx-auto max-w-7xl px-4 sm:px-6">
      <section className="hero" aria-labelledby="page-title">
        <div>
          <div className="eyebrow">A field guide to understanding</div>
          <h1 id="page-title">
            From a dip
            <br />
            to a <em>world.</em>
          </h1>
          <p className="hero-copy">Start with an unseen planet. Follow every “why?” back through light, geometry, motion, and evidence—until you reach the principles underneath.</p>
          <div className="hero-links">
            <a className="primary" href="#atlas">
              Explore the concept map
            </a>
            <a className="secondary" href="#learning-route">
              Follow a learning path
            </a>
          </div>
        </div>
        <HeroFigure />
      </section>

      <div className="lesson-strip">
        <div>
          <strong>Start with evidence</strong>
          <p>A tiny change in a real measurement.</p>
        </div>
        <div>
          <strong>Ask what it depends on</strong>
          <p>Follow prerequisites, one question at a time.</p>
        </div>
        <div>
          <strong>Name the stopping point</strong>
          <p>A definition, law, assumption, or observation.</p>
        </div>
      </div>

      <section id="atlas" ref={atlasRef} aria-labelledby="atlas-title">
        <div className="chapter-heading">
          <div>
            <div className="eyebrow">The dependency atlas</div>
            <h2 id="atlas-title">What do we need to know?</h2>
          </div>
          <p>Open a branch to see its prerequisites. Select a concept to explore the reasoning, assumptions, and a small experiment.</p>
        </div>
        <div className="tabs" role="group" aria-label="Choose a concept branch">
          {BRANCHES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="tab"
              aria-pressed={!q && id === branch}
              onClick={() => {
                setBranch(id);
                setQuery("");
                select(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="explorer">
          <div className="map-column">
            <div className="map-toolbar">
              <label className="search-wrap">
                <span className="sr-only">Search all concepts</span>
                <input type="search" placeholder="Find a concept: gravity, photons, probability…" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <button className="small-button" type="button" disabled={!!q} onClick={() => setAll(() => true)}>
                Expand branch
              </button>
              <button className="small-button" type="button" disabled={!!q} onClick={() => setAll((i) => i === 0)}>
                Collapse
              </button>
              <a className="small-button read-detail" href="#detail">
                Read selected concept
              </a>
            </div>
            <div className="map-label">
              <span>{q ? `${matches.length} matching concept${matches.length === 1 ? "" : "s"}` : N[branch].title}</span>
              <span>{Object.keys(N).length} connected concepts</span>
            </div>
            <div ref={hostRef}>
              {q ? (
                matches.length ? (
                  <ul className="tree">
                    {matches.map((n) => (
                      <li key={n.id}>
                        <button type="button" className={`leaf ${selected === n.id ? "selected" : ""}`} data-concept={n.id} onClick={() => select(n.id)}>
                          <Label n={n} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="no-results">No concepts match. Try “light”, “radius”, or “probability”.</p>
                )
              ) : (
                <ul className="tree" key={branch}>
                  <TreeNode id={branch} depth={0} selected={selected} onSelect={select} />
                </ul>
              )}
            </div>
            <p className="tree-help">Indentation means “depends on.” Shared foundations appear in more than one branch. Open questions about nature remain open.</p>
            <p className="sr-only" role="status" aria-live="polite">
              {announcement}
            </p>
          </div>
          <Detail id={selected} onNavigate={navigate} />
        </div>
      </section>

      <section className="foundations" id="foundations" aria-labelledby="foundation-title">
        <div className="foundation-intro">
          <div>
            <div className="eyebrow">Where the recursion stops</div>
            <h2 id="foundation-title">
              A foundation is not
              <br />
              always a final answer.
            </h2>
          </div>
          <p>Mathematical consequences can be derived. Physical laws are tested against nature. Instrument calibrations and stellar properties come from observations. Keeping these categories separate makes the investigation more honest—and more useful.</p>
        </div>
        <div className="foundation-rows">
          {[
            ["Mathematics & logic", "Numbers, arithmetic, sets, geometric axioms, limits, and probability axioms. These define the language of the model."],
            ["Operational definitions", "How quantities such as time, position, brightness, and temperature are defined and measured, with agreed units."],
            ["Physical laws", "Newtonian dynamics and gravity for the orbital approximation; electromagnetic and quantum physics for light and detectors."],
            ["Model assumptions", "Uniform stellar brightness, independent errors, negligible contamination, or an approximately circular orbit. These are conditions to assess, not universal truths."],
            ["Empirical inputs", "Telescope measurements, calibrations, physical constants, and estimates of stellar properties. Each needs provenance and uncertainty."],
          ].map(([h, p]) => (
            <div className="foundation-row" key={h}>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="route" id="learning-route" aria-labelledby="route-title">
        <div className="eyebrow">A path through the ideas</div>
        <h2 id="route-title">
          Follow curiosity backward.
          <br />
          Build understanding forward.
        </h2>
        <p>Notice a dip, ask why it matters, learn the smallest useful piece of theory, then return to the observation. You can measure a period before deriving orbital mechanics. You can analyze processed telescope data before building a detector.</p>
        <div className="route-list">
          {ROUTE.map((id, i) => (
            <button key={id} type="button" onClick={() => navigate(id)}>
              {i + 1}. {N[id].title}
            </button>
          ))}
        </div>
      </section>

      <section className="sources" id="sources" aria-labelledby="source-title">
        <h2 id="source-title">Keep the evidence close.</h2>
        <ul>
          {[
            ["tess", "NASA · TESS data products", "Light curves, images, and measurement metadata"],
            ["bls", "Astropy · Box Least Squares", "Transit search and mathematical assumptions"],
            ["lightkurve", "Lightkurve · Find a transit signal", "Period search, candidate peaks, and phase folding"],
            ["transit", "OpenStax · Search and discovery", "Transit geometry and planet detection"],
            ["orbits", "OpenStax · Orbits and gravity", "Newton's laws and Kepler's relationships"],
            ["stars", "OpenStax · Stellar masses and sizes", "Where external stellar properties come from"],
            ["confirm", "NASA · Confirming a planet", "Competing explanations and follow-up evidence"],
            ["methods", "NASA · Other detection methods", "Radial velocity, imaging, astrometry, and microlensing"],
          ].map(([key, title, note]) => (
            <li key={key}>
              <a href={SOURCES[key][1]} target="_blank" rel="noopener noreferrer">
                {title}
              </a>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="page-foot">
        <span>
          A theory companion to <Link href="/">the investigation</Link>
        </span>
        <button className="print-button" type="button" onClick={() => window.print()}>
          Print this view
        </button>
      </div>
    </div>
  );
}
