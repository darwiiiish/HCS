import Image from "next/image";
import type { copy, Lang } from "@/content/copy";

type Plans = (typeof copy)[Lang]["plans"];

type PlanLedgerProps = {
  plans: Plans;
};

// Plans still marked "planned" are shown blacked out. Their real wording never leaves the server:
// this component renders on the server only, and it swaps every word for nonsense of the same
// length, so the blurred shape stays true while the page source and inspector reveal nothing.
// The nonsense is drawn by CSS from a data attribute rather than written as text, so search
// engines don't index it as the page's words (and the blacked-out name isn't a heading).
const LATIN = "abcdefghijklmnopqrstuvwxyz";
const ARABIC = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي";

/** A small seeded generator, so the nonsense is the same on every render. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Replaces each letter with a random one of the same script; spaces and punctuation stay. */
const scramble = (text: string, random: () => number) =>
  text.replace(/\p{L}/gu, (letter) => {
    const pool = /\p{Script=Arabic}/u.test(letter) ? ARABIC : LATIN;
    return pool[Math.floor(random() * pool.length)];
  });

// Planned plans get neutral copies of their art, so the file names don't give the plans away either.
const IMAGES: Record<string, string> = {
  watch: "/assets/plan-watch-v2.webp",
  care: "/assets/plan-soon-a.webp",
  complete: "/assets/plan-soon-b.webp",
};

// A folio of three plates rather than pricing cards: nothing here is for sale yet, so each
// layer reads as a described scope under an arch, with the price of the plan on sale.
export default function PlanLedger({ plans }: PlanLedgerProps) {
  return (
    <section className="plans" id="plans" aria-labelledby="plans-title">
      <header className="plans__intro">
        <span className="plans__ornament" aria-hidden="true"><i /></span>
        <h2 id="plans-title">{plans.title}</h2>
      </header>

      <div className="plans__ledger">
        {plans.items.map((item, index) => {
          const soon = item.status === "planned";
          const random = seeded(index + 1);
          const show = (text: string) => (soon ? <span data-redacted={scramble(text, random)} /> : text);
          const Title = soon ? "div" : "h3";
          const hidden = soon || undefined;
          return (
            <article
              className="plans__item"
              key={index}
              data-status={item.status}
              aria-labelledby={soon ? undefined : `plan-${index}`}
              aria-label={soon ? plans.soonLabel : undefined}
            >
              <p className="plans__numeral" aria-hidden="true">{plans.numerals[index]}</p>
              <div className="plans__plate">
                {soon && <span className="plans__soon">{plans.soonLabel}</span>}
                <Image
                  className="plans__image"
                  src={IMAGES[item.key]}
                  alt=""
                  aria-hidden="true"
                  width={1122}
                  height={1402}
                  sizes="(max-width: 980px) 90vw, 30vw"
                  unoptimized
                />
              </div>
              <Title className="plans__title" id={`plan-${index}`} aria-hidden={hidden}>
                <span className="plans__house">HCS</span>
                <span className="plans__name">{show(item.name.replace(/^HCS\s+/, ""))}</span>
              </Title>
              {soon && <p className="plans__status" aria-hidden="true">{show(plans.statusLabels[item.status])}</p>}
              <p className="plans__body" aria-hidden={hidden}>{show(item.body)}</p>
              <ul className="plans__includes" aria-hidden={hidden}>
                {item.includes.map((line, lineIndex) => {
                  // "Hydration: drinking times" — the part before the colon is the line's title.
                  const colon = line.indexOf(":");
                  return (
                    <li key={lineIndex}>
                      {colon > 0
                        ? <><span className="plans__include-title">{show(line.slice(0, colon + 1))}</span>{show(line.slice(colon + 1))}</>
                        : show(line)}
                    </li>
                  );
                })}
              </ul>
              <p className="plans__price" aria-hidden={hidden}>
                <span>{show(plans.priceLabel)}</span>
                <b>{show(plans.priceValue)}</b>
              </p>
              {/* A blacked-out plan's button can't be seen, so keep it out of the tab order too. */}
              <a className="plans__action" href="#contact" tabIndex={soon ? -1 : undefined} aria-hidden={hidden}>
                {show(plans.action)}
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}
