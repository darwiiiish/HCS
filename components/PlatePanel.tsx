import type { CSSProperties } from "react";
import Image from "next/image";
import type { copy, Lang } from "@/content/copy";
import { ABOUT_PHOTO } from "@/components/placeholderPhotos";

type Plate = { eyebrow: string; title: string; body: string };
type Footer = (typeof copy)[Lang]["footer"];

type PlatePanelProps = {
  id: string;
  plate: Plate;
  /** Full-bleed photograph behind the panel. */
  src: string;
  /** Only the closing plate carries the placeholder credits and the disclosure. */
  credits?: string;
  footer?: Footer;
};

export default function PlatePanel({ id, plate, src, credits, footer }: PlatePanelProps) {
  const photos = [ABOUT_PHOTO];
  const plateStyle = { "--about-photo": `url("${src}")` } as CSSProperties;

  return (
    <section className="about" id={id} aria-labelledby={`${id}-title`} style={plateStyle}>
      <span className="about__rail-label" aria-hidden="true">{plate.eyebrow}</span>
      <div className="about__content">
        <Image className="about__mark" src="/assets/hcs-capital-horse-logo-v5.webp" alt="" aria-hidden="true" width={144} height={77} unoptimized />
        <h2 id={`${id}-title`}>{plate.title}</h2>
        <p>{plate.body}</p>
      </div>

      {footer && (
        <p className="about__disclosure">
          {footer.status}
          <span>{footer.disclosure}</span>
        </p>
      )}

      {credits && (
        <p className="about__credits">
          {credits}{" "}
          {photos.map((photo, index) => (
            <span key={photo.page}>
              <a href={photo.page} target="_blank" rel="noreferrer">{photo.credit}</a>
              {index < photos.length - 1 ? " · " : ""}
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
