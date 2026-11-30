/** A couplet whose text has not come to the browser yet: two grey bars and where it is from. */
export function CoupletPlaceholder({ source }: { source: string }) {
  return (
    <div
      data-testid="couplet-placeholder"
      role="img"
      aria-label={source ? `متن این بیت از ${source} هنوز نیومده` : "متن این بیت هنوز نیومده"}
      className="flex flex-col items-center gap-2 rounded-2xl bg-board-paper px-3 pt-3.5 pb-2.5"
    >
      <span className="h-3 w-[190px] max-w-full rounded-full bg-track-light" />
      <span className="h-3 w-[150px] max-w-full rounded-full bg-track-light" />
      <span className="text-xs text-muted">{source}</span>
    </div>
  );
}
