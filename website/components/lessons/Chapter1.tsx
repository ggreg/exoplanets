"use client";
import Link from "next/link";
import DepthChallenge from "@/components/astronomy/DepthChallenge";
import { LightCatcher, SeparationLab } from "@/components/astronomy/FaintnessLab";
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
          Point a telescope at a nearby star and you might hope to see its planets as little dots beside it. It almost never works. To see why, we will build the answer in four small steps, starting from something you already know.
        </p>

        <h3>Step 1 · Things that shine, and things that are lit</h3>
        <p>
          Objects you can see fall into two groups. Some <strong>make their own light</strong>: a candle flame, a lamp, the Sun. Others are visible only because light from somewhere else <strong>bounces off them</strong> into your eye: this page, a tree, your hand.
        </p>
        <p>
          The Moon is the best example in the sky. It looks bright, but it makes no light at all. Moonlight is sunlight that has hit grey rock and bounced. That is why the Moon has phases: you see only the part that is both lit by the Sun and turned towards you.
        </p>
        <p>
          A star is a lamp. A planet is like the Moon: in the light our eyes can see, it shines only by <strong>reflecting</strong> its star. So the question “how bright is a planet?” becomes a simpler one: <em>how much of its star’s light does it catch?</em>
        </p>

        <h3>Step 2 · How much starlight does a planet catch?</h3>
        <p>
          A star sends light out equally in every direction. Picture the light that left the star one moment ago: it now forms a thin shell, like the skin of a balloon, with the star at the centre. As the shell travels outwards it grows, and the same amount of light is spread over a bigger and bigger surface.
        </p>
        <p>
          When the shell reaches a planet at distance <Equation tex="d" />, it is a sphere of radius <Equation tex="d" />. The surface area of a sphere is <Equation tex="4\pi d^2" />. The planet blocks a small circular patch of that shell, a disk with the planet’s radius <Equation tex="R" /> and area <Equation tex="\pi R^2" />. The fraction of the star’s light that lands on the planet is one area divided by the other:
        </p>
        <Equation block tex="\text{fraction caught} \;=\; \frac{\pi R^2}{4\pi d^2} \;=\; \left(\frac{R}{2d}\right)^{2}" label="Area of the planet’s disk divided by the area of the whole shell of light. The π cancels." />

        <Prediction
          id="ch1-twice-as-far"
          prompt="Move a planet twice as far from its star, without changing its size. How much starlight does it catch now?"
          choices={[
            { value: "half", label: "Half as much" },
            { value: "quarter", label: "A quarter as much" },
            { value: "eighth", label: "An eighth as much" },
            { value: "same", label: "The same amount" },
          ]}
          correct="quarter"
          explanation={
            <>
              <p>
                A quarter. The distance <Equation tex="d" /> is squared in the formula, because the light is spread over an <em>area</em>. Twice as far means the shell of light has four times the surface, so each patch of it gets a quarter of the light. Three times as far gives a ninth. This is called an <strong>inverse-square law</strong>, and it is the reason a torch looks dim from across a field.
              </p>
            </>
          }
        />

        <p>
          Now put in real numbers for Jupiter, using standard form. Its radius is about <Equation tex="7 \times 10^{4}" /> km and it orbits <Equation tex="7.8 \times 10^{8}" /> km from the Sun:
        </p>
        <Equation block tex="\frac{R}{2d} = \frac{7\times10^{4}}{2 \times 7.8\times10^{8}} \approx 4.5\times10^{-5} \qquad\Rightarrow\qquad \left(4.5\times10^{-5}\right)^{2} \approx 2\times10^{-9}" label="Jupiter catches about two billionths of the Sun’s light." />
        <p>
          Jupiter’s clouds reflect roughly half of what arrives and absorb the rest. Half of two billionths is <strong>one billionth</strong>. Seen from far away, Jupiter is about a billion times fainter than the Sun. (This is an estimate: a planet does not reflect equally in all directions, but the size of the answer is right.)
        </p>
        <p>Check it yourself, and then try other planets:</p>

        <Figure kind="illustration" title="Light catcher: how faint is a planet next to its star?" caption="A calculation from geometry, not a measurement: the fraction of a star’s light that falls on a planet’s disk, times the share the planet reflects.">
          <LightCatcher />
        </Figure>

        <Callout title="Notice" tone="cyan">
          <p>
            Earth is smaller than Jupiter but closer to the Sun, and it still comes out several times fainter. A giant planet very close to its star catches far more light, tens of thousands of times more than Jupiter does. Hold on to that thought: being close creates a different problem, in Step 4.
          </p>
        </Callout>

        <h3>Step 3 · A faint light beside a bright one</h3>
        <p>
          Faint things are not impossible to see. Telescopes photograph galaxies far fainter than Jupiter would be. The trouble is the <strong>neighbour</strong>. At night, try to see a person standing next to a car with its headlights pointed at you: the person is lit well enough, but the glare hides them.
        </p>
        <p>
          A telescope has glare too. No telescope makes a perfectly sharp point out of a star. Every star in a picture is a small <strong>blur</strong> with a faint halo around it. A halo that is only a millionth as bright as the star is still a thousand times brighter than our planet.
        </p>

        <h3>Step 4 · …and they are very close together</h3>
        <p>
          How far apart do the star and planet <em>look</em>? What matters is an angle. An object looks smaller the further away it is, and for small angles the rule is simple:
        </p>
        <Equation block tex="\text{angle} \;\approx\; \frac{\text{size}}{\text{distance}}" label="Twice as far away, half the angle. Here “size” is the gap between star and planet, and “distance” is how far the star is from us." />
        <p>
          Stars are extremely far away, so these angles are tiny. Astronomers measure them in <strong>arcseconds</strong>: one degree cut into 3600 equal parts. The sharpest detail the Hubble Space Telescope can show in visible light is about 0.05 arcseconds. Compare that with the gap you would need to see:
        </p>

        <Figure kind="illustration" title="How far apart do they look?" caption="A calculation from geometry, not a measurement. The dashed circle is a blur of 0.05 arcseconds; the planet is drawn far brighter than it would really appear.">
          <SeparationLab />
        </Figure>

        <p>
          Jupiter seen from ten light-years away would sit clear of the star’s blur, but a billion times fainter and inside its halo. A giant planet close to its star is brighter, but the gap shrinks to less than a hundredth of the blur: star and planet become <strong>one dot</strong>.
        </p>

        <Callout title="Putting it together" tone="amber">
          <p>
            Photographing a planet is like trying to spot a firefly sitting on the rim of a lighthouse lamp, from another city. The firefly is lit, but it is a billion times fainter than the lamp, and from that far away the two are in the same place.
          </p>
        </Callout>

        <p>
          A few planets <em>have</em> been photographed directly: young giants that still glow with their own heat, orbiting far from their stars, caught with instruments that block the starlight. For the overwhelming majority, and especially for planets that hug their star, astronomers need a trick.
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
