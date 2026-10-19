"use client";

import { FormEvent, useState } from "react";
import type { copy, Lang } from "@/content/copy";

type FormCopy = (typeof copy)[Lang]["contact"]["form"];

/** The stable API (backend/), which files the message in the admin Inbox. */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

type State = "idle" | "sending" | "sent" | "error" | "busy";

export default function ContactForm({ form, lang }: { form: FormCopy; lang: Lang }) {
  const [state, setState] = useState<State>("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const data = Object.fromEntries(new FormData(element)) as Record<string, string>;
    setState("sending");
    try {
      const response = await fetch(`${API_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, language: lang }),
      });
      if (response.status === 429) return setState("busy");
      if (!response.ok) return setState("error");
      element.reset();
      setState("sent");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <p className="contact-form__done" role="status">
        {form.sent}
      </p>
    );
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <div className="contact-form__row">
        <label className="contact-form__field">
          <span>{form.name}</span>
          <input name="name" autoComplete="name" required maxLength={120} />
        </label>
        <label className="contact-form__field">
          <span>{form.email}</span>
          <input name="email" type="email" autoComplete="email" required maxLength={254} dir="ltr" />
        </label>
      </div>
      <label className="contact-form__field">
        <span>{form.subject}</span>
        <input name="subject" required maxLength={200} />
      </label>
      <label className="contact-form__field">
        <span>{form.message}</span>
        <textarea name="message" required rows={5} maxLength={10000} />
      </label>
      {/* Hidden from people; bots fill it in, and the API ignores them. */}
      <label className="contact-form__trap" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      {(state === "error" || state === "busy") && (
        <p className="contact-form__error" role="alert">
          {state === "busy" ? form.busy : form.error}
        </p>
      )}
      <button className="contact__action" type="submit" disabled={state === "sending"}>
        {state === "sending" ? form.sending : form.send}
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M4 12h15M13 5l7 7-7 7" />
        </svg>
      </button>
    </form>
  );
}
