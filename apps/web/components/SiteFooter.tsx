import { docPath } from "../lib/site";

export function SiteFooter() {
  return (
    <footer className="footer">
      <nav>
        <a href={docPath("fa", "privacy")}>حریم خصوصی</a>
        <a href={docPath("fa", "terms")}>شرایط استفاده</a>
        <a href={docPath("fa", "support")}>پشتیبانی</a>
        <a href="https://github.com/thekeyvan/yebeyt">GitHub</a>
      </nav>
      <div>
        شعرها و معنی‌ها از <a href="https://ganjoor.net">گنجور</a> · <a href="mailto:hello@yebeyt.com">hello@yebeyt.com</a>
      </div>
    </footer>
  );
}
