import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Contact = (typeof copy)[Lang]["contact"];

type ContactCloseProps = {
  contact: Contact;
  navLabel: string;
};

export default function ContactClose({ contact, navLabel }: ContactCloseProps) {
  const primary = contact.channels[0];

  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <div className="contact__ask">
        <h2 id="contact-title">{contact.title}</h2>
        <p className="contact__lede">{contact.lede}</p>
        <a className="contact__action" href={primary.href}>
          {contact.action}
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M4 12h15M13 5l7 7-7 7" />
          </svg>
        </a>

        <ul className="contact__channels">
          {contact.channels.map((channel) => (
            <li key={channel.key}>
              <a className="contact__value" href={channel.href}>{channel.value}</a>
            </li>
          ))}
        </ul>
      </div>

      <div className="contact__scene">
        <Image
          className="contact__photo"
          src="/assets/contact-horse-call-center-v1.webp"
          alt={contact.alt}
          fill
          sizes="(max-width: 720px) 100vw, 56vw"
          unoptimized
        />
      </div>

      <footer className="contact__footer" aria-label={navLabel}>
        <Image className="contact__logo" src="/assets/hcs-capital-horse-logo-v5.webp" alt="HCS" width={160} height={86} unoptimized />
      </footer>
    </section>
  );
}
