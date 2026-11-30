import { EmptyState } from "./EmptyState";
import { NotFoundArt } from "./art";

/** The line under every «پیدا نشد» (the reader's too). */
export const notFoundMessage = "شاید لینکش کامل نبوده، یا این کتاب، بازی یا آدم دیگه اینجا نیست.";

/** The picture, the line and «برو به خونه» with «برگرد» of a page that isn't there (board `EmptyNotFound`). */
export function NotFoundState({ back, title = "این صفحه پیدا نشد", titleTestId }: { back: string; title?: string; titleTestId?: string }) {
  return (
    <EmptyState
      className="pt-10"
      picture={<NotFoundArt />}
      title={title}
      titleTestId={titleTestId}
      message={notFoundMessage}
      action={{ label: "برو به خونه", href: "/" }}
      link={{ label: "برگرد", href: back }}
    />
  );
}
