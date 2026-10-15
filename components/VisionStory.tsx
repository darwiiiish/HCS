import type { copy, Lang } from "@/content/copy";

type Vision = (typeof copy)[Lang]["vision"];

/* Gold line drawings of the horse (public/assets/vision-*.webp, cropped from sign-*.png) sit on
   black, so they are screened onto the dark tiles; the stall, wall, bucket and hay are drawn here. */
const Horse = ({ name, x, y, w, h }: { name: string; x: number; y: number; w: number; h: number }) => (
  <image className="vision__horse" href={`/assets/vision-${name}.webp`} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid meet" />
);

const Pulse = ({ cx, cy, r }: { cx: number; cy: number; r: number }) => (
  <>
    <circle className="vision__pulse" cx={cx} cy={cy} r={r} />
    <circle className="vision__pulse vision__pulse--late" cx={cx} cy={cy} r={r} />
  </>
);

const STEP_ICONS = [
  // See: a lens.
  <g key="see"><circle cx="24" cy="24" r="15" /><circle cx="24" cy="24" r="7" /><circle cx="24" cy="24" r="2.5" className="vision__fill" /></g>,
  // Understand: the tracked skeleton from the video above.
  <g key="understand">
    <path d="M11 20 L33 18 L39 9 L44 13 M11 20 L6 31 M13 20 L11 38 M17 20 L19 38 M30 18 L28 38 M33 18 L35 38" />
    {[[11, 20], [33, 18], [39, 9], [11, 38], [19, 38], [28, 38], [35, 38]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" className="vision__fill" />)}
  </g>,
  // Alert: a bell.
  <g key="alert"><path d="M14 33V22a10 10 0 0 1 20 0v11l3 4H11z" /><path d="M20.5 40a3.5 3.5 0 0 0 7 0" /></g>,
];

const Case = ({ title, chip, tone = "red", children }: { title: string; chip: string; tone?: "red" | "honey"; children: React.ReactNode }) => (
  <article className="vision__case">
    <div className="vision__frame">
      <svg className="vision__art" viewBox="0 0 400 300" aria-hidden="true">{children}</svg>
      <span className="vision__chip" data-tone={tone}><i aria-hidden="true" />{chip}</span>
    </div>
    <h3>{title}</h3>
  </article>
);

export default function VisionStory({ vision }: { vision: Vision }) {
  const { cases, time } = vision;

  return (
    <section className="vision" id="features" aria-labelledby="vision-title">
      <h2 className="sr-only" id="vision-title">{vision.title}</h2>

      {/* See → understand → alert, with a pulse running along the line between them. */}
      <ol className="vision__pipeline">
        {vision.steps.map((step, i) => (
          <li key={step}>
            <span className="vision__node" aria-hidden="true"><svg viewBox="0 0 48 48">{STEP_ICONS[i]}</svg></span>
            {step}
          </li>
        ))}
      </ol>

      <div className="vision__cases">
        <Case title={cases.out.title} chip={cases.out.chip}>
          {/* Floor, the stall with its door swung open, and the horse walking away from it. */}
          <path className="vision__line vision__line--faint" d="M16 262 H384" />
          <path className="vision__line" d="M290 262 V80 H370 V262" />
          <path className="vision__line vision__door" d="M290 80 L250 104 V278 L290 262 Z" />
          <Horse name="pawing" x={10} y={88} w={240} h={176} />
        </Case>

        <Case title={cases.cast.title} chip={cases.cast.chip}>
          {/* On its back against the wall and unable to get up. */}
          <path className="vision__line vision__line--faint" d="M16 262 H360" />
          <path className="vision__line" d="M360 40 V270" />
          {[60, 100, 140, 180, 220, 260].map((y) => <path key={y} className="vision__line vision__line--faint" d={`M360 ${y} L380 ${y - 16}`} />)}
          <Horse name="rolling" x={30} y={128} w={330} h={146} />
          <Pulse cx={210} cy={200} r={78} />
        </Case>

        <Case title={cases.intake.title} chip={cases.intake.chip} tone="honey">
          {/* A water bucket well under its usual mark, and a full hay net. */}
          <path className="vision__line vision__line--faint" d="M16 262 H384" />
          <path className="vision__water" d="M84 218 L86 248 H174 L176 218 Z" />
          <path className="vision__line" d="M64 120 L80 262 H180 L196 120 Z" />
          <path className="vision__line vision__line--faint" d="M72 120 Q130 64 188 120" />
          <path className="vision__usual" d="M70 156 H190" />
          <path className="vision__low" d="M214 160 V214 M202 200 L214 216 L226 200" />
          <path className="vision__line" d="M262 96 Q320 70 362 96 L352 220 Q312 246 272 220 Z" />
          <path className="vision__hay" d="M268 112 L356 210 M268 150 L340 230 M282 96 L360 176 M262 190 L300 236 M320 84 L362 128 M356 112 L270 208 M350 150 L290 232 M330 90 L264 160 M300 88 L266 124 M362 180 L322 236" />
          <path className="vision__ok" d="M298 168 L314 184 L340 152" />
          <text className="vision__tag" x="130" y="290">{cases.intake.water}</text>
          <text className="vision__tag" x="312" y="290">{cases.intake.feed}</text>
        </Case>

        <Case title={cases.colic.title} chip={cases.colic.chip}>
          {/* Turning to look at its own flank: one of the first signs of colic. */}
          <path className="vision__line vision__line--faint" d="M16 270 H384" />
          <Horse name="flank" x={84} y={56} w={232} h={214} />
          <Pulse cx={210} cy={160} r={54} />
        </Case>
      </div>

      {/* One night: the alert at 01:42 and the hours before the 06:00 check would have found it. */}
      <figure className="vision__time">
        <figcaption><strong>{time.gain}</strong><span>{time.caption}</span></figcaption>
        <div className="vision__night" dir="ltr">
          <span className="vision__gain" aria-hidden="true" />
          <span className="vision__mark vision__mark--alert"><b>01:42</b>{time.alert}</span>
          <span className="vision__mark vision__mark--check"><b>06:00</b>{time.check}</span>
        </div>
        <p className="vision__note">{time.note}</p>
      </figure>
    </section>
  );
}
