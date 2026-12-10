# Security Specification — Agenda Caixa

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated Firebase user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Cross-tenant reads, lists, creates, updates, and deletes are strictly denied (`allow read, write: if false` default-deny net).
3. All document IDs (`userId`, `profileId`, `professionalId`, `blockId`, `clientId`, `serviceId`, `appointmentId`, `entryId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. Every string field enforces strict `.size()` upper bounds, and array fields (`closedWeekdays`, `serviceIds`) enforce `.size()` upper bounds.
5. Numeric amounts (`price`, `amount`, `commissionPercent`, `commissionAmount`, `durationMinutes`) are validated as numbers within sane ranges.

## 2. Adversarial Payloads Checked
1. Unauthenticated read of `/users/{uid}/clients/{cid}` -> Denied (`isSignedIn()`).
2. Cross-user read of `/users/{otherUid}/cashEntries/{eid}` -> Denied (`isOwner(userId)`).
3. Unverified email token writing `/users/{uid}/services/{sid}` -> Denied (`email_verified == true`).
4. Oversized document ID (`> 128` chars or containing `/` / spaces) -> Denied (`isValidId()`).
5. Oversized `coverPhotoBase64` (`> 950,000` chars) -> Denied (size check).
6. Negative or non-numeric `amount` in `cashEntries` -> Denied (`is number && >= 0`).
7. Non-string `name` in `clients` -> Denied (`is string`).
8. Unbounded `serviceIds` array (`> 50` items) -> Denied (`size() <= 50`).
9. Missing required `dateIso` on `appointments` -> Denied.
10. Missing required `type` on `cashEntries` -> Denied.
11. Unrecognized collection `/users/{uid}/secretAdmin/{id}` -> Denied (default-deny catch-all).
12. `list` query on another user's subcollection `/users/{otherUid}/appointments` -> Denied (`isOwner(userId)`).
