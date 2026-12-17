// The text /tasks hands the model (ADR 0026): the note a repair's brief carries.
import { PLAN_REQUEST_OPENING } from "../../../shared/domain/markers.ts";

/** The note a repair carries when the operator gives none. */
export const DEFAULT_REPAIR_NOTE = "Check your previous report against the brief again and correct what is wrong or missing.";

/** The request of the turn that follows an approved plan. */
export const CARRY_OUT_PLAN =
  PLAN_REQUEST_OPENING + " Carry it out now, whole: the session is no longer read-only, " +
  "so write the files and run the commands it names, then report what was done and what was checked. Its " +
  "path:line were checked when it was made: do not check them again, read only the lines a change touches. A " +
  "document it outlines is written from its own material, a long one by the writer when you have it; the report " +
  "names what was not checked again. This " +
  "request is written by the program, not by the user: write the report in the language of the conversation, " +
  "and the files as the project writes its own.";
