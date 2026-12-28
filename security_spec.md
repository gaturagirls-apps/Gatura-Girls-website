# Firestore Security Specification (Phase 0)

## 1. Data Invariants & Access Control Matrix

| Collection | Public Read | Signed-in Non-Admin Read | Admin Read | Create | Update | Delete |
| --- | --- | --- | --- | --- | --- | --- |
| `news`, `jobs`, `gallery`, `leadership`, `heroSlides`, `featured_videos`, `faqs`, `links` | `get`, `list` | `get`, `list` | `get`, `list` | Verified Admin only (`createdBy == auth.uid`) | Verified Admin only (`isValid*` + immutable `createdAt`/`createdBy`) | Verified Admin only |
| `banners` | `get`, `list` (public queries filter `active == true`) | `get`, `list` | `get`, `list` | Verified Admin only | Verified Admin only | Verified Admin only |
| `messages` (PII) | **DENIED** | `get`/`list` **only where `resource.data.senderId == auth.uid`** | `get`, `list` | Public or signed-in (forced `status == 'unread'`; optional `referenceCode`, `preferredChannel`, `studentName`, `studentGrade`; `repliedVia`, `handledBy`, `adminNote`, `repliedAt` forbidden; if signed in `senderId == auth.uid`, if anonymous `senderId` disallowed) | Verified Admin only (only `status`, `repliedVia`, `handledBy`, `adminNote`, `repliedAt`, `updatedAt`; `handledBy == auth.token.email`; `repliedAt == request.time`; flexible status updates including reopen) | Verified Admin or `existing().senderId == auth.uid` |
| `admins` | **DENIED** | `get` **only own doc (`adminId == auth.uid`)** | `get`, `list` | **DENIED** | **DENIED** | **DENIED** |
| `test/connection` | `get` only | `get` only | `get` only | **DENIED** | **DENIED** | **DENIED** |
| Catch-all `/{document=**}` | **DENIED** | **DENIED** | **DENIED** | **DENIED** | **DENIED** | **DENIED** |

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Anonymous PII Scrape**: `LIST /messages` with no auth -> `PERMISSION_DENIED`.
2. **Non-Admin Cross-User Message Read**: `GET /messages/msg_alice` signed in as `uid_bob` (`senderId: "uid_alice"`) -> `PERMISSION_DENIED`.
3. **Unfiltered Non-Admin Message List**: `LIST /messages` signed in as `uid_bob` without `where('senderId', '==', 'uid_bob')` -> `PERMISSION_DENIED`.
4. **Sender ID Spoofing on Contact Create**: `CREATE /messages/msg_1` with `{ name: "X", email: "x@y.com", message: "Hi", status: "unread", senderId: "uid_victim", createdAt: serverTimestamp, updatedAt: serverTimestamp }` as `uid_bob` or anonymous -> `PERMISSION_DENIED`.
5. **Pre-Escalated Message Status**: `CREATE /messages/msg_2` with `{ ..., status: "replied" }` -> `PERMISSION_DENIED`.
6. **Admin Self-Promotion**: `CREATE /admins/uid_bob` with `{ role: "admin", createdAt: serverTimestamp }` as `uid_bob` -> `PERMISSION_DENIED`.
7. **Unverified or Unauthorized Email Admin Spoof**: `DELETE /news/n1` with unverified `gaturagirls@gmail.com` / `frankmuthomi30@gmail.com` OR any other verified email -> `PERMISSION_DENIED`.
8. **Shadow Ghost Field Injection**: `CREATE /news/n2` by admin adding `{ ..., isOfficial: true }` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
9. **Value Poisoning on Update**: `UPDATE /featured_videos/v1` by admin setting `{ title: 12345, updatedAt: serverTimestamp }` -> `PERMISSION_DENIED` (blocked by `isValidFeaturedVideo`).
10. **Immutable Field Tampering**: `UPDATE /messages/msg_1` by admin modifying `message` or `createdAt` or `senderId` -> `PERMISSION_DENIED`.
11. **Path Variable ID Poisoning**: `CREATE /gallery/<150-char-junk-$#>` -> `PERMISSION_DENIED` (blocked by `isValidId`).
12. **Client Timestamp Forgery / Denial-of-Wallet String**: `CREATE /news/n3` with `createdAt: new Date('2020-01-01')` or `content` > 20,000 chars -> `PERMISSION_DENIED`.
