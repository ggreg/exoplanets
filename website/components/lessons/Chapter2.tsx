"use client";
import Link from "next/link";
import DetectorLab from "@/components/astronomy/DetectorLab";
import NoiseLab from "@/components/astronomy/NoiseLab";
import TessDiagram from "@/components/astronomy/TessDiagram";
import { Callout } from "@/components/ui/Controls";
import Equation from "@/components/ui/Equation";
import Figure from "@/components/ui/Figure";
import { Prediction, Reflect } from "@/components/ui/Questions";
import ChapterShell, { Section } from "./ChapterShell";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const PRODUCT = "tess2018234235059-s0002-0000000100100827-0121-s_lc.fits";

function Photo({ file, w, h, alt, credit, id, children }: { file: string; w: number; h: number; alt: string; credit: string; id: string; children: React.ReactNode }) {
  return (
    <Figure
      kind="photo"
      caption={
        <>
          {children} Photo: {credit}.{" "}
          <a className="link" href={`https://images.nasa.gov/details/${id}`} target="_blank" rel="noreferrer">
            NASA image {id}
          </a>
        </>
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${BASE}/images/${file}`} width={w} height={h} alt={alt} loading="lazy" className="h-auto w-full rounded-lg" />
    </Figure>
  );
}

export default function Chapter2() {
  return (
    <ChapterShell
      n={2}
      lede={
        <>
          To catch a planet’s shadow you need a machine that can stare at a star for weeks without blinking and notice if it dims by a fraction of a percent. NASA built one. It is called <em>TESS</em>.
        </>
      }
    >
      <Section title="The Transiting Exoplanet Survey Satellite" kicker="The instrument">
        <p>
          TESS launched on <strong>18 April 2018</strong> on a SpaceX Falcon 9 rocket from Cape Canaveral, Florida. It is a NASA Astrophysics Explorer mission, led by the Massachusetts Institute of Technology and managed by NASA’s Goddard Space Flight Center. Its job is in its name: survey the sky for planets that <em>transit</em> their stars.
        </p>
        <div className="grid gap-x-5 sm:grid-cols-[3fr_2fr] sm:items-start">
          <Photo file="tess-cleanroom.jpg" w={1920} h={1280} id="KSC-20180212-PH-JBS03_0088" credit="NASA/Ben Smegelsky, 12 February 2018" alt="Two technicians in clean-room suits steady a test stand carrying the TESS spacecraft, which is wrapped in a dark protective cover, inside a clean room tent.">
            TESS, under a protective cover and secured on a test stand, is moved into a clean room tent at NASA’s Kennedy Space Center two months before launch. The spacecraft is small — about the size of a large refrigerator.
          </Photo>
          <Photo file="tess-liftoff.jpg" w={1280} h={1920} id="KSC-20180418-PH_KLS01_0041" credit="NASA/Kim Shiflett, 18 April 2018" alt="A white Falcon 9 rocket climbing through a deep blue sky on a bright column of flame.">
            The Falcon 9 carrying TESS, shortly after liftoff.
          </Photo>
        </div>
        <p>
          TESS does not have one big telescope. It has <strong>four wide-angle cameras</strong>, each seeing a square of sky 24° on a side. Lined up, they cover a strip 24° × 96° — an enormous field of view. TESS holds that strip steady for about <strong>27 days</strong>, called a <strong>sector</strong>, then swings to the next one.
        </p>
        <Figure kind="illustration" title="One TESS sector" caption="Schematic, not to exact scale. During each sector the four cameras record the brightness of the stars in a strip reaching from near the ecliptic (the plane of Earth’s orbit) up to the ecliptic pole.">
          <TessDiagram />
        </Figure>
        <p>
          The star in this investigation, <strong>WASP-18</strong>, fell on camera 2 during <strong>Sector 2</strong>, from 23 August to 20 September 2018 — the second month of TESS’s science mission.
        </p>
      </Section>

      <Section title="From photons to numbers" kicker="How a camera measures brightness">
        <p>
          Light arrives as individual packets of energy called <strong>photons</strong>. At the back of each TESS camera sit <strong>CCD detectors</strong>: slabs of silicon divided into a grid of millions of <strong>pixels</strong>. When a photon hits a pixel it usually knocks loose one electron, and the pixel holds on to it. Leave the shutter open — an <strong>exposure</strong> — and electrons pile up. At the end, the camera counts the electrons in each pixel.
        </p>
        <p>
          More light means more electrons. So the brightness of a star is, quite literally, <em>a count</em>: electrons per second, written e⁻/s. TESS takes a 2-second exposure over and over, and for selected stars adds them up on board into one measurement every <strong>2 minutes</strong>.
        </p>
        <p>
          TESS pixels are big: each covers a patch of sky <strong>21 arcseconds</strong> across. A star is a perfect point, but the camera’s optics smear its light into a small blob spread over several pixels — the <strong>point-spread function</strong>. To measure the star you must decide <em>which pixels to add up</em>. That set of pixels is the <strong>photometric aperture</strong>.
        </p>
        <p>You do not have to imagine this. Here are real TESS pixels of WASP-18.</p>

        <Figure
          kind="real"
          wide
          title="Detector lab: real TESS pixels of WASP-18"
          caption={
            <>
              Three days of the Sector 2 target pixel file for WASP-18 (TIC 100100827), averaged in 10-minute steps. Pixel values are calibrated and background-subtracted by the mission pipeline. The fainter blob towards the lower left is light from other stars in the same patch of sky. Data: NASA TESS mission / SPOC, from the MAST archive.
            </>
          }
        >
          <DetectorLab />
        </Figure>

        <p>
          Press <strong>Play</strong> and watch the light curve build up one measurement at a time, exactly as it did on the spacecraft. Somewhere in those three days the star dims three times. Then become the pipeline: choose your own pixels and see what happens to the measurement.
        </p>

        <Prediction
          id="ch2-aperture"
          prompt="Which choice of pixels do you expect to give the steadiest (least scattered) light curve?"
          choices={[
            { value: "one", label: "Only the single brightest pixel" },
            { value: "snug", label: "A snug group of pixels covering the star’s blob" },
            { value: "all", label: "Every pixel in the image" },
          ]}
          correct="snug"
          explanation={
            <>
              <p>
                Try all three with the preset buttons and read the <em>scatter</em>. <strong>One pixel</strong> catches only part of the star’s light, and that part changes whenever the spacecraft’s pointing wobbles by a tiny fraction of a pixel. <strong>Every pixel</strong> catches all the starlight but also adds the noise of dozens of pixels that contain almost nothing but sky — plus light from neighbouring stars.
              </p>
              <p>
                The best aperture is a compromise: big enough to hold nearly all of the star’s light, small enough to leave the empty sky out. The pipeline’s choice (dashed outline) is exactly that kind of compromise.
              </p>
            </>
          }
        />
      </Section>

      <Section title="Why every measurement jitters" kicker="Noise">
        <p>
          Even a perfectly steady star measured by a perfect camera gives slightly different numbers each time. Photons arrive at random, like raindrops: if you expect <Equation tex="N" /> in an exposure, you typically get <Equation tex="N" /> give or take <Equation tex="\sqrt{N}" />. This is <strong>photon noise</strong> (or shot noise), and no engineering can remove it.
        </p>
        <Equation block tex="\frac{\text{noise}}{\text{signal}} \;=\; \frac{\sqrt{N}}{N} \;=\; \frac{1}{\sqrt{N}}" label="Collect 100× more photons and the relative noise shrinks 10×" />
        <p>
          WASP-18 delivers about 48,000 e⁻/s to TESS — some 5.7 million electrons in a 2-minute measurement. The square root of that is about 2,400, so photon noise alone is roughly 0.04 % (420 parts per million). The real light curve scatters by about 650 ppm, because sky background, detector electronics and pointing jitter all add their share.
        </p>
        <p>
          Whether a dip can be found depends on its size <em>compared with the noise</em> — the <strong>signal-to-noise ratio</strong>. Explore that with the simulator below.
        </p>

        <Figure
          kind="simulated"
          title="Noise lab: when does a dip become detectable?"
          caption="A simulation, not telescope data: a box-shaped dip plus random noise that follows the 1/√N photon-counting rule. The same settings always produce the same picture."
        >
          <NoiseLab />
        </Figure>

        <Callout title="Notice" tone="cyan">
          <p>
            Make the dip shallow until single points can no longer show it — then average exposures together. The dip reappears. Many noisy measurements, combined, beat the noise down by the square root of their number. In Chapter 4 you will use the same idea on a grand scale by stacking dozens of transits on top of each other.
          </p>
        </Callout>
      </Section>

      <Section title="Why go to space?" kicker="Space versus ground">
        <p>WASP-18 b was in fact discovered from the ground, in 2009, by the SuperWASP survey. So why launch a telescope?</p>
        <ul>
          <li>
            <strong>No atmosphere.</strong> Air turbulence makes stars twinkle and thin clouds dim them — changes far larger than a small planet’s transit.
          </li>
          <li>
            <strong>No day and night.</strong> A telescope on Earth loses its star every dawn and in every spell of bad weather. TESS watches the same stars almost without interruption for 27 days.
          </li>
          <li>
            <strong>A stable platform.</strong> TESS follows a long, looping 13.7-day orbit around Earth, in step with the Moon (two TESS orbits for each lunar orbit), which keeps it in a steady thermal environment with a clear view.
          </li>
        </ul>
        <p>Space has costs too. TESS’s cameras are small and its pixels coarse, so neighbouring stars blend together. It sees in red light (roughly 600–1000 nanometres). And it can only radio its data home when it swings close to Earth — which is why you will find a gap in the middle of the light curve.</p>
      </Section>

      <Section title="The data you will use" kicker="From pixels to a light curve">
        <p>
          Turning raw pixels into trustworthy brightness measurements is a job in itself: calibrate each pixel, subtract the sky background, choose the aperture, add up the light, and remove slow drifts caused by the spacecraft. For TESS’s 2-minute targets this is done by the <strong>Science Processing Operations Center (SPOC)</strong> pipeline at NASA’s Ames Research Center.
        </p>
        <Callout title="What this investigation uses" tone="amber">
          <p>
            The main investigation uses the <strong>pipeline-processed light curve</strong> — the column called <code>PDCSAP_FLUX</code> — exactly as archived. Doing your own photometry from the raw pixels, as you just sampled above, is an optional advanced project in <Link href="/chapter/7/">Chapter 7</Link>.
          </p>
        </Callout>
        <p>The observations are public. Anyone can download the very file used here:</p>
        <ul>
          <li>
            Exact data product:{" "}
            <a className="link break-all" href={`https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:TESS/product/${PRODUCT}`} target="_blank" rel="noreferrer">
              <code>{PRODUCT}</code>
            </a>{" "}
            (TESS Sector 2, SPOC, 2-minute cadence)
          </li>
          <li>
            Browse everything the archive holds for this star:{" "}
            <a className="link" href="https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html?searchQuery=TIC%20100100827" target="_blank" rel="noreferrer">
              MAST portal, TIC 100100827
            </a>
          </li>
          <li>
            What the files contain:{" "}
            <a className="link" href="https://heasarc.gsfc.nasa.gov/docs/tess/data-products.html" target="_blank" rel="noreferrer">
              TESS data products documentation
            </a>
          </li>
          <li>
            How this site obtained, checked and processed the data: <Link href="/method/">Data &amp; method</Link>
          </li>
        </ul>

        <Reflect
          id="ch2-noise"
          prompt="A transit of WASP-18’s planet lasts about two hours — some 60 TESS measurements. Why is a dip that lasts 60 measurements far easier to trust than one that shows up in a single measurement?"
          hint="Think about what you saw in the noise lab when you averaged exposures."
          rows={4}
        />
      </Section>

      <Section title="Next: the real light curve" kicker="Next">
        <p>
          You know how the measurements were made and why they jitter. Now look at all 27 days of them — 18,699 brightness measurements of one star — and decide for yourself whether something is there.
        </p>
      </Section>
    </ChapterShell>
  );
}
