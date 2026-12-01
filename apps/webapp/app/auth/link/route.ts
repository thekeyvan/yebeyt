import { bff } from "../../../lib/api/server";

/** `POST /auth/link`: the token of a provider to link to the signed-in account; when the answer switches the account, the new session goes into the cookies (`lib/api/bff.ts`). */
export const POST = (request: Request): Promise<Response> => bff.link(request);
