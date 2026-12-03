/** «با صدای <name>»: the reciter Ganjoor names for a recitation, a link to the reciter's page when Ganjoor gives one. */
export function ReciterLine({ name, url, className = "" }: { name: string; url?: string; className?: string }) {
  if (!name) return null;
  return (
    <span data-testid="reciter" className={className}>
      با صدای{" "}
      {url?.startsWith("https://") ? (
        <a href={url} target="_blank" rel="noopener" className="underline underline-offset-2">
          {name}
        </a>
      ) : (
        name
      )}
    </span>
  );
}
