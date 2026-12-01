import { falPageCardPng } from "../../../lib/cards/falPageCard";
import { pngResponse } from "../../../lib/cards/response";

export const GET = async () => pngResponse(await falPageCardPng());
