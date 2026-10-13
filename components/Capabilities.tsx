import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type CapabilitiesCopy = (typeof copy)[Lang]["capabilities"];

export default function Capabilities({ capabilities }: { capabilities: CapabilitiesCopy }) {
  const [behavior, visits, stableTime] = capabilities.items;

  return (
    <section className="capabilities" id="activity" aria-labelledby="capabilities-title">
      <div className="capabilities__inner">
        <header className="capabilities__heading">
          <span className="capabilities__eyebrow">{capabilities.eyebrow}</span>
          <h2 id="capabilities-title">{capabilities.title}</h2>
          <p>{capabilities.intro}</p>
        </header>

        <div className="capabilities__grid">
          <article className="capabilities__item">
            <div className="capabilities__visual capabilities__visual--behavior">
              <Image src="/assets/features-notice-pawing-v1.webp" alt={behavior.alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
              <span className="capabilities__camera-frame" aria-hidden="true" />
              <span className="capabilities__visual-label">{behavior.visualLabel}</span>
            </div>
            <div className="capabilities__copy">
              <span className="capabilities__status capabilities__status--current">{behavior.status}</span>
              <h3>{behavior.title}</h3>
              <p>{behavior.body}</p>
            </div>
          </article>

          <article className="capabilities__item">
            <div className="capabilities__visual">
              <Image src="/assets/capability-groom-visit-v1.webp" alt={visits.alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
              <span className="capabilities__visual-label">{visits.visualLabel}</span>
            </div>
            <div className="capabilities__copy">
              <span className="capabilities__status">{visits.status}</span>
              <h3>{visits.title}</h3>
              <p>{visits.body}</p>
            </div>
          </article>

          <article className="capabilities__item">
            <div className="capabilities__visual capabilities__visual--movement">
              <div className="capabilities__movement-frame">
                <Image src="/assets/activity-horse-out-v1.webp" alt={stableTime.outAlt} fill sizes="(max-width: 760px) 50vw, 17vw" />
                <span>{stableTime.outLabel}</span>
              </div>
              <div className="capabilities__movement-frame">
                <Image src="/assets/activity-horse-return-v1.webp" alt={stableTime.returnAlt} fill sizes="(max-width: 760px) 50vw, 17vw" />
                <span>{stableTime.returnLabel}</span>
              </div>
            </div>
            <div className="capabilities__copy">
              <span className="capabilities__status">{stableTime.status}</span>
              <h3>{stableTime.title}</h3>
              <p>{stableTime.body}</p>
            </div>
          </article>
        </div>

        <p className="capabilities__note">{capabilities.note}</p>
      </div>
    </section>
  );
}
