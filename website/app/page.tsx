import HeroTransit from "@/components/ui/HeroTransit";
import { StartButton, StoryPath } from "@/components/ui/HomeProgress";

const FACTS = [
  ["Target", "WASP-18", "a star in the southern constellation Phoenix"],
  ["Telescope", "TESS", "NASA space telescope, launched 2018"],
  ["Observations", "18,699", "brightness measurements, 2 minutes apart"],
  ["Duration", "27 days", "August – September 2018"],
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line-soft">
        <div className="starfield" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-20">
          <div>
            <p className="eyebrow animate-rise text-amber">A scientific investigation · real NASA data</p>
            <h1 className="mt-5 animate-rise font-display text-[clamp(2.8rem,7vw,5.4rem)] font-medium leading-[0.98] tracking-tight text-paper">
              Discover a world
              <br />
              <em className="font-normal text-star">hidden in starlight</em>
            </h1>
            <p className="lede mt-7 max-w-xl animate-rise text-paper-dim">
              Somewhere in a month of brightness measurements of one distant star is the shadow of a planet nobody can see. Find it yourself — with the same data and the same methods astronomers use.
            </p>
            <div className="mt-9 flex animate-rise flex-wrap items-center gap-3">
              <StartButton />
            </div>
            <p className="mt-5 text-sm text-paper-mute">Seven chapters · about two hours · nothing to install · your work stays on this device</p>
          </div>
          <div className="panel overflow-hidden !rounded-2xl">
            <HeroTransit />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="briefing">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="eyebrow">Mission briefing</p>
            <h2 id="briefing" className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-paper">
              You are the detective. The star is the witness.
            </h2>
            <div className="prose-sci mt-6">
              <p>
                In 2018 NASA’s <strong>Transiting Exoplanet Survey Satellite</strong> stared at a patch of southern sky for 27 days and recorded how bright each star was, every two minutes. Those measurements are public.
              </p>
              <p>
                You will take the record for one star, <strong>WASP-18</strong>, and work out — from the data alone — whether something is orbiting it, how often it goes around, and how big it is. Only at the end will you open the published results
                and compare.
              </p>
            </div>
          </div>
          <div>
            <dl className="grid grid-cols-2 gap-3">
              {FACTS.map(([k, v, s]) => (
                <div key={k} className="panel p-5">
                  <dt className="eyebrow">{k}</dt>
                  <dd className="num mt-2 text-3xl text-paper">{v}</dd>
                  <dd className="mt-1 text-sm text-paper-mute">{s}</dd>
                </div>
              ))}
            </dl>
            <div className="panel mt-3 p-5">
              <p className="eyebrow text-cyan">Rules of this investigation</p>
              <ul className="mt-3 grid gap-2 text-[0.95rem] leading-relaxed text-paper-dim">
                <li>
                  <strong className="text-paper">Real data.</strong> Every plot marked “real observations” is unaltered archive data. Animations are marked as illustrations.
                </li>
                <li>
                  <strong className="text-paper">Predict first.</strong> You commit to an answer before you see it.
                </li>
                <li>
                  <strong className="text-paper">No peeking.</strong> The search never sees the published period. The answer book opens in Chapter 6.
                </li>
                <li>
                  <strong className="text-paper">Honest limits.</strong> You will say what you have shown — and what you have not.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6" aria-labelledby="path">
        <div className="mx-auto max-w-2xl">
          <p className="eyebrow">How it will go</p>
          <h2 id="path" className="mt-3 font-display text-4xl font-medium tracking-tight text-paper">
            Seven questions, in order
          </h2>
          <p className="mt-4 leading-relaxed text-paper-dim">Each chapter answers one question and hands you the next. You do not need to choose anything: start at the first, and keep going.</p>
        </div>
        <div className="mt-8">
          <StoryPath />
        </div>
        <div className="mx-auto mt-10 max-w-2xl">
          <StartButton />
        </div>
      </section>
    </>
  );
}
