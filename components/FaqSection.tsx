import type { copy, Lang } from "@/content/copy";
import { SITE_URL } from "@/content/site";

type Faq = (typeof copy)[Lang]["faq"];

type FaqSectionProps = {
  faq: Faq;
  lang: Lang;
};

// Plain <details> rows: every answer is in the HTML, so it opens without JavaScript and search
// engines read all of it. The same questions go out as FAQPage data for search and AI answers.
export default function FaqSection({ faq, lang }: FaqSectionProps) {
  const number = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en", { minimumIntegerDigits: 2 });
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${SITE_URL}/${lang}#faq`,
    inLanguage: lang,
    mainEntity: faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  return (
    <section className="faq" id="faq" aria-labelledby="faq-title">
      <div className="faq__inner">
        <header className="faq__intro">
          <span className="faq__ornament" aria-hidden="true"><i /></span>
          <p className="faq__eyebrow">{faq.eyebrow}</p>
          <h2 id="faq-title">{faq.title}</h2>
          <p className="faq__lede">{faq.intro}</p>
          <p className="faq__more">
            <span>{faq.more}</span>
            <a className="faq__action" href="#contact">{faq.action}</a>
          </p>
        </header>

        <div className="faq__list">
          {faq.items.map((item, index) => (
            <details className="faq__item" key={item.q} open={index === 0}>
              <summary>
                <span className="faq__number" aria-hidden="true">{number.format(index + 1)}</span>
                <h3 className="faq__question">{item.q}</h3>
                <span className="faq__sign" aria-hidden="true" />
              </summary>
              <p className="faq__answer">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
    </section>
  );
}
