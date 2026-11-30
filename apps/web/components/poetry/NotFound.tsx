import { Frame } from "../site/Frame";

/** The Persian «پیدا نشد» page, in the site's frame (app/(fa)/not-found.tsx). */
export function NotFound() {
  return (
    <Frame>
      <section className="s-wrap s-notfound">
        <h1>این صفحه پیدا نشد</h1>
        <p>ممکنه آدرس اشتباه باشه یا این شعر جایی که فکر می‌کنی نباشه.</p>
        <div className="s-buttons">
          <a className="s-btn s-web s-web-lapis" href="/poets">
            شاعرها
          </a>
          <a className="s-btn s-web s-web-white" href="/">
            صفحه‌ی اصلی
          </a>
        </div>
      </section>
    </Frame>
  );
}
