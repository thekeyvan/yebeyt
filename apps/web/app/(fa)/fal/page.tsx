import { FalPage } from "../../../components/fal/FalPage";
import { FAL_DESCRIPTION, FAL_TITLE } from "../../../lib/fal/copy";
import { page } from "../../../lib/poetry/seo";

export const metadata = page("/fal", `${FAL_TITLE} · یه بیت`, FAL_DESCRIPTION);

export default FalPage;
