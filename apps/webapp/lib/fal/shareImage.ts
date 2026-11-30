import { falStoryImage } from "./story";

const fileName = "yebeyt-fal.png";

/** The card as a file, drawn ahead of the tap: a share sheet must be opened inside the gesture, which drawing (it waits for the fonts) would outlast. */
export async function falStoryFile(couplet: { m1: string; m2: string }, sentence: string | undefined): Promise<File> {
  return new File([await falStoryImage(couplet, sentence)], fileName, { type: "image/png" });
}

/** «ذخیره»: the picture as a download. */
export function saveFile(file: File): void {
  const address = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: address, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
}

/** «استوری»: the picture through the browser's share sheet where it takes files; elsewhere it is saved as a file. A closed share sheet is not a failure. */
export async function shareFile(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  saveFile(file);
}
