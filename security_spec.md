# Dakjam Security Specification

## 1. Data Invariants
1. Every tenant document in `/tenants/{tenantId}` is bound to an immutable `ownerUid` matching `request.auth.uid` on creation, `companyName` must contain non-whitespace characters, and `auditApproved` must always start as `false` (even for admins).
2. Audit-approved tenants (`auditApproved == true`) cannot be deleted by non-admin owners to preserve compliance history.
3. Only verified authenticated users (`request.auth.token.email_verified == true`) can access tenant resources, and `list` queries are strictly constrained to `isAdmin() || resource.data.ownerUid == request.auth.uid`.
4. Subcollection documents (`oauthVault`, `contentAssets`, `quotaAuditLedger`) cannot exist without an existing parent `/tenants/{tenantId}` owned by the same `ownerUid` (enforced via `incoming().ownerUid == request.auth.uid` statically first, then `isTenantOwner(tenantId)`).
5. `oauthVault` documents enforce `(tenantId, channelId)` uniqueness by requiring `vaultId == channelId`, require `sealed_v1_` token format (blocking raw plaintext refresh tokens), allowlist the `scopes` array via `.hasOnly(...)` against the 5 authorized YouTube scopes, and restrict deletion exclusively to the tenant owner.
6. `contentAssets` strictly enforce the enums `assetType in ['SoundRecording', 'MusicVideo', 'Composition', 'WebFilm']` and `matchPolicy in ['Monetize', 'Track', 'Block']`, and require at least one changed field on update (`affectedKeys().size() > 0`).
7. `quotaAuditLedger` documents are strictly append-only (`allow update: if false; allow delete: if false;`), allowlist `operation` to the 7 YouTube API operations, enforce non-negative integer bounds (`0..1000000`), and require at least one bucket to be strictly greater than zero.

## 2. Adversarial Security Test Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Tenant Create**: Creating `/tenants/t1` with `ownerUid: "victim_uid"` while signed in as `"attacker_uid"`.
2. **Self-Approval Escalation**: Creating `/tenants/t1` as a non-admin with `auditApproved: true`.
3. **Owner Audit Override**: Updating `/tenants/t1` as tenant owner to flip `auditApproved` to `true`.
4. **Shadow Field Injection on Tenant**: Creating `/tenants/t1` with extra field `isAdmin: true`.
5. **Cross-Tenant Read/List**: Querying `/tenants` or `/tenants/other_tenant/oauthVault` owned by another user.
6. **Unverified Email Write**: Attempting any write with `email_verified: false`.
7. **Orphaned Subcollection Write**: Creating `/tenants/nonexistent/contentAssets/a1` when parent tenant does not exist.
8. **Invalid Asset Enum (`assetType`)**: Creating a `contentAssets` doc with `assetType: "Podcast"`.
9. **Invalid Match Policy (`matchPolicy`)**: Updating a `contentAssets` doc to `matchPolicy: "Ignore"`.
10. **Vault Uniqueness / ID Mismatch**: Creating `/tenants/t1/oauthVault/v1` where `channelId` does not match `vaultId`.
11. **Negative Quota Manipulation**: Creating a `quotaAuditLedger` entry with `generalPoolUnits: -500`.
12. **Audit Ledger Update Tampering**: Attempting to `update` an existing `/tenants/t1/quotaAuditLedger/l1` entry.
13. **Audit Ledger Delete Tampering**: Attempting to `delete` an existing `/tenants/t1/quotaAuditLedger/l1` entry to erase quota usage.
14. **Raw Plaintext OAuth Token Write**: Creating an `oauthVault` entry with an unsealed refresh token (`1//0gRawToken...`) lacking the `sealed_v1_` prefix.
15. **Non-Allowlisted OAuth Scope Injection**: Creating an `oauthVault` entry with `scopes: ['https://www.googleapis.com/auth/youtube.readonly', 12345]`.
16. **Whitespace-Only Company Name**: Creating `/tenants/t1` with `companyName: "   "`.
17. **Disallowed Quota Operation / Zero-Unit Spam**: Creating a `quotaAuditLedger` entry with `operation: "evil.op"` or `uploadBucketUnits: 0, generalPoolUnits: 0`.
18. **Deleting an Audit-Approved Tenant**: Attempting as non-admin owner to `delete` `/tenants/t1` where `auditApproved == true`.
