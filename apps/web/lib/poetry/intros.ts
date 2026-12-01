// Our own two-paragraph introduction of each poet (tools/ganjoor/intros.json, copied into data/ by scripts/copy-data.mjs). Server only; read once.
import { readData } from "../data";

export type Intro = [string, string];

export const poetIntro = (slug: string): Intro | undefined => readData<Record<string, Intro>>("intros.json")[slug];
