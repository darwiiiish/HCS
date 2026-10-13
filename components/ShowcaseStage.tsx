import Image from "next/image";
import AppScreens from "./AppScreens";
import type { copy, Lang } from "@/content/copy";

type Showcase = (typeof copy)[Lang]["showcase"];

export default function ShowcaseStage({
  showcase,
  dir,
}: {
  showcase: Showcase;
  dir: "ltr" | "rtl";
}) {
  return (
    <section className="watch-evidence" id="app" aria-labelledby="showcase-title">
      <AppScreens dir={dir} />
      <div className="watch-evidence__content">
        <p className="watch-evidence__brand">
          <Image src="/assets/hcs-mark-v1.webp" alt="" aria-hidden="true" width={36} height={52} unoptimized />
          <span>{showcase.title}</span>
        </p>
        <h2 id="showcase-title">{showcase.headline}</h2>
        <p className="watch-evidence__promise">{showcase.promise}</p>
        <p className="watch-evidence__description">{showcase.lede}</p>
        <a className="watch-evidence__action" href="#contact">
          <span>{showcase.action}</span>
          <span aria-hidden="true">→</span>
        </a>
        <p className="watch-evidence__mobile-note">{showcase.mobileNote}</p>
      </div>

      <p className="watch-evidence__note">{showcase.note}</p>
    </section>
  );
}
