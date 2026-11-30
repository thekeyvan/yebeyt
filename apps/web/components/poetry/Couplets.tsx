import { persianNumber } from "../../lib/persian";
import type { Couplet } from "../../lib/poetry/models";
import { cleanText } from "../../lib/poetry/text";

/** On a phone the couplets after this many are folded behind «<n> بیت دیگه ↓»; on a desktop all show. */
export const PHONE_VISIBLE = 6;
/** The first couplets whose meaning is open. */
const OPEN = 2;

function Row({ couplet, number }: { couplet: Couplet; number: number }) {
  const n = persianNumber(number);
  return (
    <li className="s-couplet" id={`b${number}`}>
      <b className="s-couplet-n">{n}</b>
      <p className="s-couplet-text" lang="fa">
        <span>{cleanText(couplet.m1)}</span>
        {couplet.m2 && <span>{cleanText(couplet.m2)}</span>}
      </p>
      {couplet.meaning && (
        <details className="s-cmeaning" {...(number <= OPEN ? { open: true } : {})}>
          <summary>
            <span className="s-cm-desktop">معنی</span>
            <span className="s-cm-phone">{n} · معنی</span>
          </summary>
          <p>{cleanText(couplet.meaning)}</p>
          {couplet.ai && <small>با کمک هوش مصنوعی</small>}
        </details>
      )}
    </li>
  );
}

/**
 * Every couplet in one card. Two hemistichs side by side on a desktop, stacked and centred on a phone. Each meaning is a <details>
 * (its text is in the HTML closed too); the first two are open. The couplets past the sixth sit in a second <details>, which a desktop
 * stylesheet shows open, so nothing needs JavaScript and all the text is in the page.
 */
export function Couplets({ couplets }: { couplets: Couplet[] }) {
  const head = couplets.slice(0, PHONE_VISIBLE);
  const rest = couplets.slice(PHONE_VISIBLE);
  return (
    <div className="s-card s-couplets">
      <ol>
        {head.map((couplet, i) => (
          <Row key={i} couplet={couplet} number={i + 1} />
        ))}
      </ol>
      {rest.length > 0 && (
        <>
          <input className="s-more-box" type="checkbox" id="more-couplets" aria-label={`${persianNumber(rest.length)} بیت دیگه`} />
          <label className="s-more" htmlFor="more-couplets">
            {persianNumber(rest.length)} بیت دیگه ↓
          </label>
          <ol className="s-rest" start={PHONE_VISIBLE + 1}>
            {rest.map((couplet, i) => (
              <Row key={i} couplet={couplet} number={PHONE_VISIBLE + i + 1} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
