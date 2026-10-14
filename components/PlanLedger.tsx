import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Plans = (typeof copy)[Lang]["plans"];

type PlanLedgerProps = {
  plans: Plans;
};

// A folio of three plates rather than pricing cards: nothing here is for sale yet, so each
// layer reads as a described scope under an arch, with the price stated as unset.
export default function PlanLedger({ plans }: PlanLedgerProps) {
  return (
    <section className="plans" id="plans" aria-labelledby="plans-title">
      <header className="plans__intro">
        <span className="plans__ornament" aria-hidden="true"><i /></span>
        <h2 id="plans-title">{plans.title}</h2>
      </header>

      <div className="plans__ledger">
        {plans.items.map((item, index) => (
          <article className="plans__item" key={item.key} data-status={item.status} aria-labelledby={`plan-${item.key}`}>
            <p className="plans__numeral" aria-hidden="true">{plans.numerals[index]}</p>
            <div className="plans__plate">
              <Image
                className="plans__image"
                src={`/assets/plan-${item.key}-${item.key === "care" ? "v3" : "v2"}.webp`}
                alt=""
                aria-hidden="true"
                width={1122}
                height={1402}
                sizes="(max-width: 980px) 90vw, 30vw"
                unoptimized
              />
            </div>
            <h3 id={`plan-${item.key}`}>
              <span className="plans__house">HCS</span>
              <span className="plans__name">{item.name.replace(/^HCS\s+/, "")}</span>
            </h3>
            <p className="plans__status">{plans.statusLabels[item.status]}</p>
            <p className="plans__body">{item.body}</p>
            <ul className="plans__includes">
              {item.includes.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <p className="plans__price">
              <span>{plans.priceLabel}</span>
              <b>{plans.priceValue}</b>
            </p>
            <a className="plans__action" href="#contact">{plans.action}</a>
          </article>
        ))}
      </div>
    </section>
  );
}
