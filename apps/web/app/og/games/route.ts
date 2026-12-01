import { gamesCardPng } from "../../../lib/cards/ogHome";
import { pngResponse } from "../../../lib/cards/response";

export const GET = async () => pngResponse(await gamesCardPng());
