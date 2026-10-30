import Image from "next/image";
import { BRAND_FULL } from "@/content/site";
import { businessEmail, enquiryHref, type CompanyReview } from "@/content/company-review";
import type { Lang } from "@/content/copy";

type Props = { content: CompanyReview };

export function ProductReadiness({ content: { readiness: t } }: Props) {
  return (
    <section className="company-section readiness" id="readiness" aria-labelledby="readiness-title">
      <div className="company-inner company-split">
        <header className="company-heading"><h2 id="readiness-title">{t.title}</h2><p>{t.intro}</p></header>
        <dl className="readiness__ledger">
          {t.rows.map(row => <div key={row.title}><dt>{row.title}<span>{row.status}</span></dt><dd>{row.body}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

export function ValidationEvidence({ content: { evidence: t } }: Props) {
  return (
    <section className="company-section evidence" id="validation" aria-labelledby="validation-title">
      <div className="company-inner">
        <header className="company-heading"><h2 id="validation-title">{t.title}</h2><p>{t.intro}</p></header>
        <div className="evidence__comparison">
          <div><h3>{t.shownTitle}</h3><ul>{t.shown.map(item => <li key={item}>{item}</li>)}</ul></div>
          <div><h3>{t.nextTitle}</h3><ul>{t.next.map(item => <li key={item}>{item}</li>)}</ul></div>
        </div>
        <p className="company-note">{t.note}</p>
        <details className="company-disclosure"><summary>{t.footage}</summary><p>{t.footageBody}</p></details>
      </div>
    </section>
  );
}

export function DeploymentSetup({ content: { setup: t } }: Props) {
  return (
    <section className="company-section setup" id="setup" aria-labelledby="setup-title">
      <div className="company-inner company-split">
        <header className="company-heading"><h2 id="setup-title">{t.title}</h2><p>{t.intro}</p><p className="company-note">{t.note}</p></header>
        <ol className="setup__steps">
          {t.steps.map((step, index) => <li key={step.title}><span className="setup__number" aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p>{step.body}</p></div></li>)}
        </ol>
      </div>
    </section>
  );
}

export function FounderTeam({ content: { team: t } }: Props) {
  return (
    <section className="company-section team" id="team" aria-labelledby="team-title">
      <div className="company-inner company-split">
        <header className="company-heading"><h2 id="team-title">{t.title}</h2><p>{t.intro}</p></header>
        <div className="team__people">
          {t.people.map(person => <article key={person.name}><h3><bdi>{person.name}</bdi></h3><p>{person.role}</p></article>)}
          <p className="team__invitation">{t.body}</p>
          <a className="company-link" href={enquiryHref("HCS — meet the founders")}>{t.action}<Arrow /></a>
        </div>
      </div>
    </section>
  );
}

export function Partnership({ content: { partnership: t }, lang }: Props & { lang: Lang }) {
  return (
    <section className="company-section partnership" id="partnership" aria-labelledby="partnership-title">
      <div className="company-inner">
        <header className="company-heading"><h2 id="partnership-title">{t.title}</h2><p>{t.intro}</p></header>
        <div className="partnership__routes">
          {t.routes.map(route => <article key={route.title}><h3>{route.title}</h3><p>{route.body}</p><a className="company-link" href={enquiryHref(route.subject)}>{route.action}<Arrow /></a></article>)}
        </div>
        <div className="partnership__guide"><a className="company-button" href={`/hcs-discussion-guide-${lang}.txt`} download>{t.guide}<Arrow /></a><p>{t.guideNote}</p></div>
        <p className="company-note">{t.note}</p>
      </div>
    </section>
  );
}

export function PracticalQuestions({ content: { faq: t } }: Props) {
  return (
    <section className="company-section questions" id="questions" aria-labelledby="questions-title">
      <div className="company-inner company-split">
        <header className="company-heading"><h2 id="questions-title">{t.title}</h2></header>
        <div className="questions__list">{t.items.map(item => <details className="company-disclosure" key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</div>
      </div>
    </section>
  );
}

export function CompanyContact({ content: { contact: t } }: Props) {
  return (
    <section className="company-section company-contact" id="contact" aria-labelledby="company-contact-title">
      <div className="company-inner">
        <div className="company-contact__main">
          <div className="company-heading"><h2 id="company-contact-title">{t.title}</h2><p>{t.body}</p><a className="company-button" href={enquiryHref(t.subject)}>{t.action}<Arrow /></a><a className="company-contact__email" href={enquiryHref(t.subject)}>{businessEmail}</a></div>
          <Image src="/assets/capability-location-charcoal-v4.webp" alt="" width={960} height={720} sizes="(max-width: 700px) 85vw, 40vw" />
        </div>
        <footer className="company-contact__footer">
          <div><Image src="/assets/hcs-capital-horse-logo-v5.webp" alt={BRAND_FULL} width={120} height={64} /><p>{t.footer}</p></div>
          <p>{t.disclosure}</p><a href="#main">{t.back}</a>
        </footer>
      </div>
    </section>
  );
}

function Arrow() {
  return <svg className="company-arrow" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>;
}
