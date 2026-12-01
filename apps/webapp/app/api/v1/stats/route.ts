import { createStatsDoor } from "../../../../lib/stats/door";

/** The usage stats of the browser (`lib/stats`): checked here and handed to our Umami, never to the API server and never with the session. */
const door = createStatsDoor({
  umamiUrl: () => (process.env.UMAMI_URL ?? "").trim(),
  websiteId: () => (process.env.UMAMI_WEBAPP_WEBSITE_ID ?? "").trim(),
});

export const POST = (request: Request): Promise<Response> => door(request);
