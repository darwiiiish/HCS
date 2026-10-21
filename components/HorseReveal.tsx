import HeroAnatomy from "@/components/HeroAnatomy";
import HorseIdle from "@/components/HorseIdle";
import { BLANK, MOBILE, WIDE } from "@/components/heroMedia";

type HorseRevealProps = {
  alt: string;
  mark: readonly string[];
};

const ROOM = "/assets/hero-background-room-v1.webp";
const PORTRAIT = "/assets/hero-mobile-portrait-v2.webp";
// What next/image `fill` used to set: an absolutely placed <img> otherwise keeps its intrinsic size.
const FILL = { width: "100%", height: "100%" };

export default function HorseReveal({ alt, mark }: HorseRevealProps) {
  return (
    <div className="horse-reveal" role="img" aria-label={alt}>
      {/* Each layout preloads and fetches only its own plate: a hidden <img> still downloads,
          so the other layout's <source> is a 1px blank. */}
      <link rel="preload" as="image" href={ROOM} media={WIDE} fetchPriority="high" />
      <link rel="preload" as="image" href={PORTRAIT} media={MOBILE} fetchPriority="high" />
      <picture>
        <source media={MOBILE} srcSet={BLANK} />
        <img className="horse-reveal__image horse-reveal__image--wide r-hero-scene" src={ROOM} alt="" aria-hidden="true" style={FILL} fetchPriority="high" />
      </picture>
      <span className="horse-reveal__wordmark" aria-hidden="true"><span className="horse-reveal__wordmark-ink">{mark.map((part, i) => <span key={i}>{part}</span>)}</span></span>
      <HorseIdle />
      <HeroAnatomy />
      <picture>
        <source media={WIDE} srcSet={BLANK} />
        <img className="horse-reveal__image horse-reveal__image--mobile" src={PORTRAIT} alt="" aria-hidden="true" style={FILL} fetchPriority="high" />
      </picture>
    </div>
  );
}
