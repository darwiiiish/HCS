import Image from "next/image";
import HeroAnatomy from "@/components/HeroAnatomy";
import HorseIdle from "@/components/HorseIdle";

type HorseRevealProps = {
  alt: string;
  mark: readonly string[];
};

export default function HorseReveal({ alt, mark }: HorseRevealProps) {
  return (
    <div className="horse-reveal" role="img" aria-label={alt}>
      <Image
        className="horse-reveal__image horse-reveal__image--wide r-hero-scene"
        src="/assets/hero-arabian-ultrawide-21x9-v4-clean.webp"
        alt=""
        aria-hidden="true"
        fill
        priority
        unoptimized
        sizes="100vw"
      />
      <span className="horse-reveal__wordmark" aria-hidden="true"><span className="horse-reveal__wordmark-ink">{mark.map((part, i) => <span key={i}>{part}</span>)}</span></span>
      <HorseIdle />
      <HeroAnatomy />
      <Image
        className="horse-reveal__image horse-reveal__image--mobile"
        src="/assets/hero-mobile-portrait-v2.webp"
        alt=""
        aria-hidden="true"
        fill
        priority
        unoptimized
        sizes="100vw"
      />
    </div>
  );
}
