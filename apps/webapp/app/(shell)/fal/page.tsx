import type { Metadata } from "next";
import { FalScreen } from "../../../components/fal/FalScreen";

export const metadata: Metadata = { title: "فال حافظ" };

/** «فال حافظ» opened by its link: the cover is just there (a layer of its own, over the page), and closing goes to the games tab. Opened inside the app, `@game` shows it instead. */
export default function FalPage() {
  return <FalScreen modal={false} start="intro" />;
}
