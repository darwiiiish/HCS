import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Vision = (typeof copy)[Lang]["vision"];

/* Charcoal studies share the capability gallery's ivory and sepia palette. */
const Scene = ({ name }: { name: "out" | "cast" | "intake" | "colic" }) => (
  <Image className="vision__scene" src={`/assets/vision-${name}-charcoal-v3.webp`} alt="" width={1200} height={900} sizes="(max-width: 600px) 92vw, (max-width: 1100px) 45vw, 23vw" />
);

const STEP_ART = ["see", "understand", "alert"] as const;

const Case = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <article className="vision__case">
    <div className="vision__frame">
      <div className="vision__art" aria-hidden="true">{children}</div>
    </div>
    <h3>{title}</h3>
  </article>
);

export default function VisionStory({ vision }: { vision: Vision }) {
  const { cases } = vision;

  return (
    <section className="vision" id="features" aria-labelledby="vision-title">
      <h2 className="sr-only" id="vision-title">{vision.title}</h2>

      {/* Three stages, illustrated in the same charcoal language as the scenes. */}
      <ol className="vision__pipeline">
        {vision.steps.map((step, i) => (
          <li key={step}>
            <Image className="vision__process-art" src={"/assets/vision-process-" + STEP_ART[i] + "-charcoal-v3.webp"} alt="" width={480} height={480} sizes="88px" />
            <div className="vision__process-copy"><h3>{step}</h3><p>{vision.stepDetails[i]}</p></div>
          </li>
        ))}
      </ol>

      <div className="vision__cases">
        <Case title={cases.out.title}>
          <Scene name="out" />
        </Case>
        <Case title={cases.cast.title}>
          <Scene name="cast" />

        </Case>
        <Case title={cases.intake.title}>
          <Scene name="intake" />

        </Case>
        <Case title={cases.colic.title}>
          <Scene name="colic" />

        </Case>
      </div>

    </section>
  );
}
