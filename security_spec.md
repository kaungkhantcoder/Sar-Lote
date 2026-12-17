# Sar Lote — Phase 1 Firestore Security Specification

## Data Invariants
1. **PII Isolation**: User email addresses reside exclusively under `/users/{userId}/private/info` and are only readable/writable by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Ownership Integrity**: Every `/profiles/{userId}` and `/workspaces/{workspaceId}` document must bind `ownerId` to `request.auth.uid`, immutable after creation.
3. **System-Managed Quota & Freeze Integrity**: Clients cannot elevate `tier` beyond `'free'` or fabricate `streakFreezes` (> 0 on create, or modified on client update).
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`, and `createdAt` is immutable on update.
5. **Strict Schema Enforcement**: No shadow/unknown fields (`hasOnly`), bounded string lengths, regex-validated document IDs (`^[a-zA-Z0-9_\-]+$`), and scoped list queries (`resource.data.ownerId == request.auth.uid`).

## Dirty Dozen Adversarial Payloads (All Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/profiles/{userId}`.
2. Unverified email user creating `/users/{userId}/private/info`.
3. Cross-user read (`get`) on `/users/{otherUid}/private/info`.
4. Blanket `list` query on `/workspaces` without `ownerId == request.auth.uid` filter.
5. Spoofed `ownerId` on `/workspaces/{id}` create (`ownerId: "victim-uid"`).
6. Shadow field injection on `/profiles/{uid}` create (e.g., `isAdmin: true`).
7. Self-upgrading `tier: "pro"` on `/profiles/{uid}` create or update.
8. Self-granting `streakFreezes: 99` on `/profiles/{uid}` create or update.
9. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
10. Oversized `displayName` (> 80 chars) or `name` (> 80 chars) resource exhaustion payload.
11. Invalid `themeId` enum (`"cyberpunk"`) or invalid `dailyGoalMinutes` (`999`).
12. Path ID poisoning (`{workspaceId}` exceeding 128 chars or containing invalid symbols).
