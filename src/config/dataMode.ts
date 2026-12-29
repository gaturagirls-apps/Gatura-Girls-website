/**
 * Controls whether public visitors read school content from bundled static data
 * or live from Firestore.
 *
 * - true  (recommended for surges / free plan): Ordinary visitors trigger ZERO
 *         Firestore reads or writes. Only the parent enquiry form writes once
 *         on submit, and the Admin Console loads live Firestore data after sign-in.
 * - false (undo / live mode): Public pages read from Firestore with localStorage
 *         caching and TTLs.
 *
 * To undo static mode later, change this single line to `false` and redeploy.
 */
export const PUBLIC_STATIC_MODE = true;
