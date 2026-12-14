"use client";
import Link from "next/link";
import DepthChallenge from "@/components/astronomy/DepthChallenge";
import OrbitLab from "@/components/astronomy/OrbitLab";
import TransitOdds from "@/components/astronomy/TransitOdds";
import { Callout } from "@/components/ui/Controls";
import Equation from "@/components/ui/Equation";
import Figure from "@/components/ui/Figure";
import { Prediction, Reflect, Reveal } from "@/components/ui/Questions";
import ChapterShell, { Section } from "./ChapterShell";

export default function Chapter1() {
  return (
    <ChapterShell
      n={1}
      lede={
        <>
          Thousands of planets are known to orbit other stars. Almost none of them has ever been <em>seen</em>. In this investigation you will find one yourself — not in a picture, but hidden in a month of brightness measurements of a single star.
        </>
      }
    >
      <Section title="Why you can’t just take a picture" kicker="The problem">
        <p>
          Point a telescope at a nearby star and you might hope to see its planets as little dots beside it. Two things stand in the way, and both are brutal.
        </p>
        <ul>
          <li>
            <strong>Contrast.</strong> A planet makes no light of its own in visible wavelengths; it only reflects a sliver of its star’s. Seen from far away, Jupiter is roughly a <em>billion</em> times fainter than the Sun. Finding it is like spotting a firefly sitting on the rim of a lighthouse lamp.
          </li>
          <li>
            <strong>Separation.</strong> Stars are so distant that a whole planetary system shrinks to a single point. The firefly and the lighthouse are in another city — and they are a hand’s width apart.
          </li>
        </ul>
        <p>
          A few planets <em>have</em> been photographed directly: young, still-glowing giants orbiting far from their stars, caught with instruments that block the starlight. For the overwhelming majority — and especially for planets that hug their star — astronomers need a trick.
        </p>
        <Callout title="The trick" tone="violet">
          <p>
            Stop trying to see the planet. <strong>Watch the star instead</strong>, very carefully, and look for what the planet does to it.
          </p>
        </Callout>
      </Section>

      <Section title="A shadow you can measure" kicker="The idea">
        <p>
          If a planet’s orbit happens to be lined up with our line of sight, then once every orbit the planet passes between us and its star. It is far too small and far away to be seen as a dot on the star — the star itself is only a point of light in the telescope. But while the planet is in front, it blocks a little of the star’s light, and the star looks <strong>very slightly dimmer</strong>. Astronomers call this a <strong>transit</strong>.
        </p>
        <p>
          Below is a model star and planet. The left panel shows the system from outside; the right panel shows what you would see along the telescope’s line of sight if you could zoom in impossibly far. The graph underneath records the one thing a real telescope actually measures: <em>total brightness</em>.
        </p>

        <Figure
          kind="illustration"
          wide
          title="Orbit lab: one system, two points of view"
          caption={
            <>
              A geometrically exact model, not data: the star is a uniformly bright disk, the orbit a circle, distances are in units of the star’s radius. In the outside view the planet is drawn larger than life so you can find it. Real stars are a little darker towards their edge — you will meet that in Chapter 5.
            </>
          }
        >
          <OrbitLab />
        </Figure>

        <p>Three experiments to try before reading on:</p>
        <ol>
          <li>
            Slowly lower the <strong>inclination</strong> from 90°. At some angle the dip gets shallower, then vanishes completely — yet the planet is still there, orbiting exactly as before.
          </li>
          <li>
            Press <strong>Match the telescope’s view</strong>, then drag the outside view around. The orbit that looked like a thin line is a circle seen almost edge-on.
          </li>
          <li>
            Change the <strong>planet size</strong> and watch the depth of the dip. Then change the <strong>orbit radius</strong> and watch how long the dip lasts compared with the whole orbit.
          </li>
        </ol>

        <Reveal label="What did experiment 1 show?">
          <p>
            A transit only happens if the planet’s path crosses the star’s disk <em>as seen from Earth</em>. The distance by which the planet misses the centre of the disk is called the <strong>impact parameter</strong>, <Equation tex="b = a\cos i" /> (in stellar radii). If <Equation tex="b" /> is larger than about 1, the planet passes above or below the star and the brightness never changes.
          </p>
          <p>The transit method can only find planets whose orbits happen to be tilted the right way. It is blind to all the others.</p>
        </Reveal>
      </Section>

      <Section title="How deep is the dip?" kicker="Your first prediction">
        <p>
          Scientists do not just watch what happens — they say what they expect <em>first</em>, so that nature can prove them wrong. You will be asked to do the same throughout this investigation. Your predictions are saved on this device and appear in your final report.
        </p>

        <Prediction
          id="ch1-double-radius"
          prompt="A planet crosses its star and the brightness dips. If the planet’s radius were twice as large, how would the depth of the dip change?"
          choices={[
            { value: "x2", label: "It would be 2× deeper" },
            { value: "x4", label: "It would be 4× deeper" },
            { value: "x8", label: "It would be 8× deeper" },
            { value: "same", label: "It would not change" },
          ]}
          correct="x4"
          explanation={
            <>
              <p>
                What matters is how much of the star’s disk is <strong>covered</strong> — an area. Double the radius of a circle and its area grows four times. Test it below: set a radius, then press <em>Double the radius</em>.
              </p>
            </>
          }
        >
          <Figure kind="illustration" title="Test your prediction" caption="Exact geometry for a dark planet in front of a uniformly bright star.">
            <DepthChallenge />
          </Figure>
        </Prediction>

        <p>Written as an equation, the fraction of light blocked — the <strong>transit depth</strong> — is the ratio of two areas:</p>
        <Equation block tex="\delta \;=\; \frac{\pi R_p^{2}}{\pi R_\star^{2}} \;=\; \left(\frac{R_p}{R_\star}\right)^{2}" label="Transit depth = (planet radius ÷ star radius) squared" />
        <p>
          Read it backwards and it becomes a measuring tool: <strong>measure the depth, and you know the size of the planet relative to its star</strong> — for an object you cannot even see. A Jupiter-sized planet in front of a Sun-sized star gives about 1 %. An Earth-sized one gives less than 0.01 %.
        </p>
      </Section>

      <Section title="Lucky alignments" kicker="A second prediction">
        <p>You saw that tilting the orbit makes the transit disappear. So how often does nature hand us an orbit tilted just right?</p>
        <Prediction
          id="ch1-transit-odds"
          prompt="Imagine many stars, each with a planet orbiting 5 stellar radii from its centre, with orbits tilted at random. For roughly what fraction would we see transits from Earth?"
          choices={[
            { value: "all", label: "Nearly all of them" },
            { value: "half", label: "About half" },
            { value: "fifth", label: "About 1 in 5" },
            { value: "thousand", label: "About 1 in 1000" },
          ]}
          correct="fifth"
          explanation={
            <>
              <p>
                For randomly oriented orbits the chance of a transit is close to <Equation tex="R_\star / a" /> — the star’s radius divided by the orbit’s radius. At <Equation tex="a = 5\,R_\star" /> that is about 1 in 5. The closer the planet, the better the odds; move it out to where Earth orbits the Sun and they fall below 1 in 200.
              </p>
              <p>This is why transit surveys watch <em>huge</em> numbers of stars at once, and why they find close-in planets most easily.</p>
            </>
          }
        >
          <TransitOdds />
        </Prediction>
      </Section>

      <Section title="What a light curve can tell you" kicker="Reading the signal">
        <p>
          A graph of brightness against time is called a <strong>light curve</strong>. The one you made in the orbit lab contains a surprising amount of information, and each feature points at something physical:
        </p>
        <div className="overflow-x-auto">
          <table className="sci">
            <thead>
              <tr>
                <th>What you measure</th>
                <th>What it tells you</th>
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="!text-paper">Time between dips</td>
                <td>The orbital period — the planet’s “year”</td>
                <td>One dip per orbit, on a perfectly regular schedule</td>
              </tr>
              <tr>
                <td className="!text-paper">Depth of the dip</td>
                <td>The planet’s size relative to the star</td>
                <td>Depth = (R<sub>p</sub>/R<sub>★</sub>)²</td>
              </tr>
              <tr>
                <td className="!text-paper">Duration of the dip</td>
                <td>How fast the planet moves and which part of the disk it crosses</td>
                <td>A crossing near the edge is shorter than one through the centre</td>
              </tr>
              <tr>
                <td className="!text-paper">Shape of the edges</td>
                <td>How long the planet takes to slide fully onto the disk</td>
                <td>Bigger planets and grazing paths give gentler slopes</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          The most important word in that table is <strong>regular</strong>. Plenty of things can make a star flicker once. Only something in orbit makes it dip by the same amount, for the same length of time, again and again, like clockwork. That repetition is what you will hunt for in <Link href="/chapter/4/">Chapter 4</Link>.
        </p>

        <Reflect
          id="ch1-explain"
          prompt="In your own words: how can astronomers discover a planet they cannot see? And name one kind of planet this method would miss."
          hint="Two or three sentences is plenty. You can come back and improve this later."
          rows={4}
        />
      </Section>

      <Section title="Where this is going" kicker="Next">
        <p>
          Everything on this page was a model: clean, noiseless, and made up. From here on the investigation uses <strong>real measurements</strong> of a real star, WASP-18, taken by a NASA space telescope. Real data are messier — and far more interesting. First, meet the instrument that collected them.
        </p>
      </Section>
    </ChapterShell>
  );
}
