"use client";

import { useRef, useState } from "react";
import type { copy, Lang } from "@/content/copy";
import ContactForm from "./ContactForm";

type Contact = (typeof copy)[Lang]["contact"];

/**
 * The contact section's button, and the pop-up it opens with the form.
 * Escape, the close button or a click outside closes it; each opening
 * starts with an empty form.
 */
export default function ContactDialog({ contact, lang }: { contact: Contact; lang: Lang }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opening, setOpening] = useState(0);

  function open() {
    setOpening((n) => n + 1);
    dialog.current?.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  return (
    <>
      <button className="contact__action" type="button" onClick={open} aria-haspopup="dialog">
        {contact.action}
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M4 12h15M13 5l7 7-7 7" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        className="contact-dialog"
        aria-labelledby="contact-dialog-title"
        // A click on the backdrop lands on the dialog itself.
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        <div className="contact-dialog__panel">
          <header className="contact-dialog__head">
            <h2 id="contact-dialog-title">{contact.action}</h2>
            <button className="contact-dialog__close" type="button" onClick={close} aria-label={contact.form.close}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <p className="contact-dialog__lede">{contact.form.intro}</p>
          <ContactForm key={opening} form={contact.form} lang={lang} />
        </div>
      </dialog>
    </>
  );
}
