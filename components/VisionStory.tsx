import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Vision = (typeof copy)[Lang]["vision"];

/* Complete engraved scenes share one palette and composition. */
const Scene = ({ name }: { name: "out" | "cast" | "intake" | "colic" }) => (
  <Image className="vision__scene" src={`/assets/vision-${name}-v2.webp`} alt="" width={1200} height={900} sizes="(max-width: 600px) 92vw, (max-width: 1100px) 45vw, 23vw" />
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
  const { cases, time } = vision;

  return (
    <section className="vision" id="features" aria-labelledby="vision-title">
      <h2 className="sr-only" id="vision-title">{vision.title}</h2>

      {/* Three stages, illustrated in the same engraved language as the scenes. */}
      <ol className="vision__pipeline">
        {vision.steps.map((step, i) => (
          <li key={step}>
            <Image className="vision__process-art" src={"/assets/vision-process-" + STEP_ART[i] + "-transparent-v2.webp"} alt="" width={480} height={480} sizes="72px" />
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

      <figure className="vision__time">
        <figcaption>
          <h3>{time.title}</h3>
          <p><strong><bdi>{time.gain}</bdi></strong> {time.caption}</p>
        </figcaption>
        <div className="vision__comparison">
          <div className="vision__moment vision__moment--alert">
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M22 5A12 12 0 1 0 27 22 11 11 0 0 1 22 5Z" /></svg>
            <span>{time.alert}</span><time dateTime="01:42">01:42</time>
          </div>
          <span className="vision__interval" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>
          <div className="vision__moment vision__moment--check">
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 24h26 M8 20a8 8 0 0 1 16 0 M16 4v4 M5 10l3 3 M27 10l-3 3 M2 19h3 M27 19h3" /></svg>
            <span>{time.check}</span><time dateTime="06:00">06:00</time>
          </div>
          <p className="vision__note">{time.note}</p>
        </div>
      </figure>
    </section>
  );
}
