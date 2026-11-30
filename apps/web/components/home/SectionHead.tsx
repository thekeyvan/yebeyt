/** A section's H2 with an optional line under it and a link at the far end. */
export function SectionHead({ id, title, sub, link }: { id: string; title: string; sub?: string; link?: { href: string; label: string } }) {
  return (
    <div className="s-head">
      <div>
        <h2 id={id}>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {link && <a href={link.href}>{link.label}</a>}
    </div>
  );
}
