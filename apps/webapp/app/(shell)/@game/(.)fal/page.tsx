import { FalScreen } from "../../../../components/fal/FalScreen";

/** «فال حافظ» opened from inside the app: it rises over the page it came from, which stays under it, and closing goes back to it. */
export default function FalOverPage() {
  return <FalScreen modal start="intro" />;
}
