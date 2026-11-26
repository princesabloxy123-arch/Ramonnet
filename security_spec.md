# Security Specification — Ramon Pablo K9

## 1. Data Invariants

1. **Client Ownership & PII Isolation**: `/clients/{userId}` stores PII (`email`, `phone`, `neighborhood`, `city`). Only the authenticated verified owner (`request.auth.uid == userId`) or verified Admin (`isAdmin()`) may read or update it. Blanket `isSignedIn()` reads are prohibited.
2. **Master Gate for Dogs Subcollection**: A dog record under `/clients/{userId}/dogs/{dogId}` can only be created or accessed if the parent `/clients/{userId}` document exists and belongs to the authenticated user (or via verified Admin).
3. **Global Consistency on Training Orders**: An order in `/orders/{orderId}` can only be created by an authenticated verified user whose `/clients/{uid}` registration document already exists, with `userId == request.auth.uid` and initial `status` restricted to `'aguardando_pagamento'` or `'visita_agendada'`.
4. **Terminal State Locking on Orders**: Once an order's `status` reaches `'concluido'` or `'cancelado'`, non-admin clients cannot perform any further updates. Admin retains override authority to correct records.
5. **Exclusive Admin Feed Publishing**: `/feed_posts/{postId}` is publicly readable for verified feed types (`'training_video'` | `'client_review'`), containing zero private PII. All create, update, and delete operations are strictly limited to verified Admin (`isAdmin()`).
6. **Temporal Integrity & Immutability**: All `createdAt` and `updatedAt` timestamps must match `request.time`. Ownership fields (`userId`, `authorId`) and `createdAt` are immutable after creation.
7. **Admin Escalation Prevention**: Client writes to `/admins/{adminUid}` are unconditionally denied.
8. **FCM Token Privacy Isolation**: `/fcm_subscriptions/{userId}` stores private device push tokens. Access is strictly limited to `isOwner(userId)` or verified `isAdmin()`.
9. **Admin-Only Notification Emission & Target Isolation**: `/notifications/{notificationId}` can only be created or deleted by verified Admin (`isAdmin()`). Broadcast notifications (`audience == 'all'`) are readable by all visitors; personal visit-status alerts (`audience == 'user'`) require an existing `/clients/{targetUserId}` document on create and are readable strictly by `isOwner(targetUserId)` or verified `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Context | Expected Result |
|---|---------------|-------------|-----------------------------|-----------------|
| 1 | **Shadow Field Injection** | `/clients/userA` (create) | Valid ClientProfile + `{ "role": "admin", "isVerified": true }` | `PERMISSION_DENIED` (`hasOnly` blocks shadow keys) |
| 2 | **Identity Spoofing on Create** | `/clients/userB` (create as `userA`) | `{ "userId": "userB", ... }` while `auth.uid == "userA"` | `PERMISSION_DENIED` (`userId == request.auth.uid`) |
| 3 | **Unverified Email Admin Spoof** | `/feed_posts/post1` (create) | `auth.token.email == "princesabloxy123@gmail.com"`, `email_verified == false` | `PERMISSION_DENIED` (`email_verified == true` required) |
| 4 | **PII Cross-User Read** | `/clients/userB` (get as `userA`) | Authenticated non-admin `userA` reading `userB`'s phone/email | `PERMISSION_DENIED` (PII strictly owner/admin) |
| 5 | **Unfiltered List Scraping** | `/orders` (list as `userA` without `where`) | Unscoped `getDocs(collection(db, 'orders'))` as normal client | `PERMISSION_DENIED` (`resource.data.userId == request.auth.uid`) |
| 6 | **Orphaned Order Creation** | `/orders/ord1` (create as unregistered `userC`) | Valid order payload when `/clients/userC` does not exist | `PERMISSION_DENIED` (`exists(/clients/$(uid))` guard) |
| 7 | **Order State Shortcutting** | `/orders/ord1` (create as `userA`) | Order created with `status: "pacote_ativo"` or `"concluido"` | `PERMISSION_DENIED` (initial status restricted) |
| 8 | **Terminal State Mutation** | `/orders/ord1` (update as `userA`) | Updating `preferredDate` when `existing().status == "concluido"` | `PERMISSION_DENIED` (terminal state lock) |
| 9 | **Client Feed Vandalism** | `/feed_posts/post1` (create/delete as `userA`) | Non-admin user posting fake training video or deleting Ramon's video | `PERMISSION_DENIED` (`isAdmin()` only) |
| 10 | **Resource Poisoning via ID** | `/orders/` + 300-char junk ID (create) | Oversized / special-char doc ID `../../../etc/passwd` | `PERMISSION_DENIED` (`isValidId` regex + size <= 128) |
| 11 | **Value Poisoning on Update** | `/clients/userA` (update) | Updating allowed key `phone` to 2000-character string or boolean `true` | `PERMISSION_DENIED` (`isValidClientProfile` enforces type & maxLength) |
| 12 | **Timestamp Backdating & Admin Self-Grant** | `/admins/userA` or `/orders/ord1` | Creating `/admins/userA` OR setting `createdAt` to client date != `request.time` | `PERMISSION_DENIED` (`allow write: if false` / `== request.time`) |
| 13 | **FCM Token Cross-User Theft** | `/fcm_subscriptions/userB` (get as `userA`) | Non-admin reading another user's private FCM device token | `PERMISSION_DENIED` (strictly `isOwner(userId)` or `isAdmin()`) |
| 14 | **Unauthorized Notification Spoof** | `/notifications/notif1` (create as `userA`) | Non-admin attempting to broadcast fake training or visit status alert | `PERMISSION_DENIED` (`isAdmin()` + `exists(/clients/targetUserId)` required) |
