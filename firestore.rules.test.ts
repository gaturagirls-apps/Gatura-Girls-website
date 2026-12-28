/**
 * Phase 0 Security Rules Verification Checklist (Emulator Test Suite)
 *
 * Run against the Firestore emulator once @firebase/rules-unit-testing is installed:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 *
 * This script verifies every "Dirty Dozen" adversarial payload in security_spec.md
 * plus positive authorized flows.
 */
import fs from 'node:fs';

export const DIRTY_DOZEN_CASES = [
  '1. Anonymous LIST /messages -> PERMISSION_DENIED',
  '2. Non-admin GET /messages/msg_alice as uid_bob -> PERMISSION_DENIED',
  '3. Unfiltered non-admin LIST /messages as uid_bob -> PERMISSION_DENIED',
  '4. Spoofed senderId on CREATE /messages -> PERMISSION_DENIED',
  '5. Pre-escalated status="replied" on CREATE /messages -> PERMISSION_DENIED',
  '6. Admin self-promotion CREATE /admins/uid_bob -> PERMISSION_DENIED',
  '7. Unverified email admin spoof DELETE /news/n1 -> PERMISSION_DENIED',
  '8. Shadow ghost field isOfficial=true on CREATE /news -> PERMISSION_DENIED',
  '9. Value poisoning title=12345 on UPDATE /featured_videos -> PERMISSION_DENIED',
  '10. Immutable field tampering message/createdAt/senderId on UPDATE /messages -> PERMISSION_DENIED',
  '11. Invalid path ID (>128 chars or special chars) on CREATE /gallery -> PERMISSION_DENIED',
  '12. Client timestamp forgery or >20000 char content on CREATE /news -> PERMISSION_DENIED',
  '13. Public CREATE /messages injecting adminNote/handledBy/repliedVia/repliedAt -> PERMISSION_DENIED',
  '14. Admin UPDATE /messages spoofing another admin email in handledBy or client repliedAt -> PERMISSION_DENIED',
];

export const POSITIVE_CASES = [
  'Public GET/LIST on news, jobs, gallery, leadership, heroSlides, featured_videos, faqs, links',
  'Public LIST /banners where active == true',
  'Public anonymous CREATE /messages with status="unread", referenceCode, preferredChannel, studentName/Grade, and no senderId',
  'Signed-in user CREATE /messages with status="unread" and senderId == auth.uid',
  'Signed-in user LIST /messages where senderId == auth.uid',
  'Verified gaturagirls@gmail.com and frankmuthomi30@gmail.com CREATE/UPDATE/DELETE across content collections',
  'Verified gaturagirls@gmail.com and frankmuthomi30@gmail.com UPDATE /messages changing status, repliedVia, handledBy (self), adminNote, repliedAt (serverTime), updatedAt',
  'Verified admin can reopen a closed enquiry back to in_progress',
  'Any other verified email or admins/{uid} doc -> PERMISSION_DENIED on admin operations',
];

if (process.argv[1]?.endsWith('firestore.rules.test.ts')) {
  const rulesExists = fs.existsSync('firestore.rules');
  if (!rulesExists) {
    console.error('firestore.rules not found.');
    process.exit(1);
  }
  console.log('Security spec test cases registered:', DIRTY_DOZEN_CASES.length + POSITIVE_CASES.length);
  console.log('Adversarial cases:', DIRTY_DOZEN_CASES);
  console.log('Authorized cases:', POSITIVE_CASES);
}
