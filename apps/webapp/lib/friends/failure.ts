import { isOffline, messageOf } from "../account/api";
import type { Phase } from "./models";

/** The phase of a first load that failed: the line for the person, and whether it was the connection or the server. */
export const failedPhase = (error: unknown, message: string = messageOf(error)): Phase => ({ kind: "failed", message, offline: isOffline(error) });
