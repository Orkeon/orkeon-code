// The markers of /dev-batches: the openings of a log entry's detail that the run writes and reads back (ADR 0026).

/** The detail that opens a stop because the next batch's review could not run (G1). */
export const REVIEW_NOT_RUN = "BLOCKED — review not run";

/** In a launch's detail, the audits the batch's verdict file held then: a typed run tells an audit since by them. */
export const auditsDetail = (audits: number): string => `audits ${audits}`;
/** That count read back. */
export const AUDITS_DETAIL = /(?:^|\s)audits (\d+)\b/;
