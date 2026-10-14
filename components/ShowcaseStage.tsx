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
      <header className="watch-evidence__header">
        <p className="watch-evidence__brand">
          <Image src="/assets/hcs-capital-horse-logo-v1.webp" alt="" aria-hidden="true" width={96} height={48} unoptimized />
          <span>{showcase.title}</span>
        </p>
        <h2 id="showcase-title">{showcase.tagline}</h2>
      </header>
      <AppScreens dir={dir} />
    </section>
  );
}
