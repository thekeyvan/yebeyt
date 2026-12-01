import { FalPage } from "../../../components/fal/FalPage";
import { FAL_DESCRIPTION, FAL_TITLE } from "../../../lib/fal/copy";
import { FAL_SHARE } from "../../../lib/share";
import { page } from "../../../lib/poetry/seo";

export const metadata = page("/fal", `${FAL_TITLE} · یه بیت`, FAL_DESCRIPTION, "website", FAL_SHARE);

export default FalPage;
