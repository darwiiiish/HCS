import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Features = (typeof copy)[Lang]["features"];

// YOLO26s horse detections on the real footage, translated to the 720 × 530 crops.
function HorseDetection({ box }: { box: [number, number, number, number] }) {
  const [x, y, width, height] = box;
  return (
    <svg className="features-flow__horse-detection" viewBox="0 0 720 530" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect x={x} y={y} width={width} height={height} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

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
            <Image src="/assets/features-watch-real-white-v1.webp" alt={flow.steps[0].alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
            <HorseDetection box={[79.85, 6.54, 563.39, 321.36]} />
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
            <Image src="/assets/features-notice-real-white-v1.webp" alt={flow.steps[1].alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
            <HorseDetection box={[112.25, 6.61, 484.93, 358.26]} />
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
            <Image src="/assets/features-dashboard-home-v4.webp" alt={flow.steps[2].alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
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
