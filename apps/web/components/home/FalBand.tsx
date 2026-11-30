export function FalBand() {
  return (
    <section className="s-falband" aria-labelledby="fal-title">
      <div className="s-falband-art" aria-hidden="true">
        <span className="s-book">
          <b>دیوان</b>
          <i />
        </span>
      </div>
      <div className="s-falband-text">
        <span className="s-chip-amber">همین‌جا، روی همین صفحه</span>
        <h2 id="fal-title">فال حافظ بگیر</h2>
        <p>نیت کن، دیوان رو نگه دار، غزلت باز می‌شه. با «حافظ چی می‌گه؟» به زبون ساده، کل غزل و خوانشش.</p>
        <a className="s-btn s-fal-btn" href="/fal">
          نیت کن و فال بگیر
        </a>
      </div>
    </section>
  );
}
