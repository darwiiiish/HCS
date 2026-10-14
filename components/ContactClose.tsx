import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Contact = (typeof copy)[Lang]["contact"];
type Footer = (typeof copy)[Lang]["footer"];

type ContactCloseProps = {
  contact: Contact;
  footer: Footer;
  navLabel: string;
};

export default function ContactClose({ contact, footer, navLabel }: ContactCloseProps) {
  const primary = contact.channels[0];

  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <Image
        className="contact__photo"
        src="/assets/contact-horse-call-center-v1.webp"
        alt={contact.alt}
        fill
        sizes="100vw"
        unoptimized
      />
      <span className="contact__veil" aria-hidden="true" />

      <div className="contact__ask">
        <h2 id="contact-title">{contact.title}</h2>
        <p className="contact__lede">{contact.lede}</p>
        <a className="contact__action" href={primary.href}>{contact.action}</a>

        <ul className="contact__channels">
          {contact.channels.map((channel) => (
            <li key={channel.key}>
              <a className="contact__value" href={channel.href}>{channel.value}</a>
            </li>
          ))}
        </ul>
        <p className="contact__note">{contact.note}</p>
      </div>

      <footer className="contact__footer" aria-label={navLabel}>
        <p className="contact__status">{footer.status}</p>
        <p className="contact__closing">{contact.closing}</p>
        <Image className="contact__logo" src="/assets/hcs-capital-horse-logo-v5.webp" alt="HCS" width={160} height={86} unoptimized />
      </footer>
    </section>
  );
}
