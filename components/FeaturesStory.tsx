import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Features = (typeof copy)[Lang]["features"];

export default function FeaturesStory({ features }: { features: Features }) {
  const { flow } = features;

  return (
    <section className="features-flow" id="features" aria-labelledby="features-title">
      <div className="features-flow__heading">
        <span className="features-flow__brand" aria-hidden="true"><i />HCS<i /></span>
        <h2 id="features-title">{flow.title}</h2>
        <p>{flow.intro}</p>
      </div>

      <ol className="features-flow__flow">
        <li className="features-flow__chapter">
          <div className="features-flow__chapter-head">
            <span className="features-flow__number" aria-hidden="true">{flow.steps[0].number}</span>
            <h3>{flow.steps[0].title}</h3>
            <span className="features-flow__chapter-rule" aria-hidden="true" />
          </div>
          <p className="features-flow__description">{flow.steps[0].body}</p>
          <div className="features-flow__picture features-flow__picture--watch">
            <Image src="/assets/features-watch-stall-v2.webp" alt={flow.steps[0].alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
            <span className="features-flow__watch-caption">{flow.watchCaption}</span>
          </div>
        </li>

        <li className="features-flow__chapter">
          <div className="features-flow__chapter-head">
            <span className="features-flow__number" aria-hidden="true">{flow.steps[1].number}</span>
            <h3>{flow.steps[1].title}</h3>
            <span className="features-flow__chapter-rule" aria-hidden="true" />
          </div>
          <p className="features-flow__description">{flow.steps[1].body}</p>
          <div className="features-flow__picture features-flow__picture--notice">
            <Image src="/assets/features-notice-pawing-v1.webp" alt={flow.steps[1].alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
            <span className="features-flow__camera-label" aria-hidden="true">HCS <span /> {flow.cameraLabel}</span>
            <span className="features-flow__camera-corners" aria-hidden="true" />
            <span className="features-flow__detected">{flow.detectedLabel}</span>
          </div>
        </li>

        <li className="features-flow__chapter">
          <div className="features-flow__chapter-head">
            <span className="features-flow__number" aria-hidden="true">{flow.steps[2].number}</span>
            <h3>{flow.steps[2].title}</h3>
            <span className="features-flow__chapter-rule" aria-hidden="true" />
          </div>
          <p className="features-flow__description">{flow.steps[2].body}</p>
          <div className="features-flow__picture features-flow__picture--alert">
            <Image src="/assets/features-alert-man-v1.webp" alt={flow.steps[2].alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
          </div>
        </li>
      </ol>

      <div className="features-flow__foot">
        <span className="features-flow__foot-rule" aria-hidden="true" />
        <span>{flow.focus}</span>
        <span className="features-flow__foot-rule" aria-hidden="true" />
      </div>
    </section>
  );
}
