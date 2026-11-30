import { levelName } from "./badges";
import { persianDigits } from "../persian";

/** The words for a player with no badge yet (Me/Profile/BadgesScreen.swift `NewPlayer`). */
export const newPlayerHint = "اولین نشانت یه بازی فاصله داره";

/** «نوآموز · ۰ امتیاز · رشته ۰ روز» */
export const newPlayerSummary = (points: number, streak: number): string => `${levelName(points)} · ${persianDigits(points)} امتیاز · رشته ${persianDigits(streak)} روز`;
