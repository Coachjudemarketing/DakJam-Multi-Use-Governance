import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  ASSET_TYPES,
  ID_PATTERN,
  MATCH_POLICIES,
  MAX_COMPANY_NAME_LENGTH,
  MAX_ID_LENGTH,
  MAX_OPERATION_LENGTH,
  MAX_SCOPES,
  MAX_TOKEN_LENGTH,
  STANDARD_YOUTUBE_SCOPES,
  YOUTUBE_OPERATION_COSTS,
  type AssetType,
  type ContentAsset,
  type MatchPolicy,
  type OAuthVaultEntry,
  type QuotaAuditLedgerEntry,
  type Tenant,
} from '../types/dakjam.ts';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  return null;
}

export function isValidIdentifier(value: string): boolean {
  return value.length >= 1 && value.length <= MAX_ID_LENGTH && ID_PATTERN.test(value);
}

export function isSuperAdmin(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

export function generateShortId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${randomPart}`;
}

const SEALED_TOKEN_PATTERN = /^sealed_v1_[a-zA-Z0-9_\-]{8,1014}$/;

export async function sealRefreshToken(rawToken: string): Promise<string> {
  const trimmed = rawToken.trim();
  if (trimmed.length < 8) {
    throw new Error('Refresh token payload must be at least 8 characters.');
  }
  if (trimmed.startsWith('sealed_v1_')) {
    const candidate = trimmed.slice(0, MAX_TOKEN_LENGTH);
    if (!SEALED_TOKEN_PATTERN.test(candidate)) {
      throw new Error('Pre-sealed token must use valid sealed_v1_ alphanumeric format.');
    }
    return candidate;
  }
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API is required to seal refresh tokens securely.');
  }
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(trimmed));
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sealed_v1_${hex.slice(0, 48)}`.slice(0, MAX_TOKEN_LENGTH);
}

export function subscribeTenants(
  uid: string,
  onData: (tenants: Tenant[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'tenants';
  const q = isSuperAdmin()
    ? query(collection(db, path), orderBy('createdAt', 'desc'))
    : query(collection(db, path), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Tenant[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          tenantId: String(data.tenantId ?? d.id),
          companyName: String(data.companyName ?? ''),
          auditApproved: Boolean(data.auditApproved),
          ownerUid: String(data.ownerUid ?? ''),
          createdAt: toDate(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function createTenant(companyNameInput: string): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const companyName = companyNameInput.trim().slice(0, MAX_COMPANY_NAME_LENGTH);
  if (!companyName) throw new Error('Company name is required.');

  const tenantId = generateShortId('ten');
  const path = `tenants/${tenantId}`;

  try {
    await setDoc(doc(db, 'tenants', tenantId), {
      tenantId,
      companyName,
      auditApproved: false,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });
    return tenantId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTenantCompanyName(tenantId: string, companyNameInput: string): Promise<void> {
  const companyName = companyNameInput.trim().slice(0, MAX_COMPANY_NAME_LENGTH);
  if (!companyName) throw new Error('Company name cannot be empty.');
  const path = `tenants/${tenantId}`;
  try {
    await updateDoc(doc(db, 'tenants', tenantId), { companyName });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setTenantAuditApproval(tenantId: string, auditApproved: boolean): Promise<void> {
  const path = `tenants/${tenantId}`;
  try {
    await updateDoc(doc(db, 'tenants', tenantId), { auditApproved });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTenant(tenantId: string): Promise<void> {
  const path = `tenants/${tenantId}`;
  try {
    await deleteDoc(doc(db, 'tenants', tenantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeOAuthVault(
  tenant: Tenant,
  viewerUid: string,
  onData: (entries: OAuthVaultEntry[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `tenants/${tenant.tenantId}/oauthVault`;
  const colRef = collection(db, 'tenants', tenant.tenantId, 'oauthVault');
  const q =
    isSuperAdmin() && tenant.ownerUid !== viewerUid
      ? query(colRef, orderBy('updatedAt', 'desc'))
      : query(colRef, where('ownerUid', '==', viewerUid), orderBy('updatedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: OAuthVaultEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          vaultId: String(data.vaultId ?? d.id),
          tenantId: String(data.tenantId ?? tenant.tenantId),
          ownerUid: String(data.ownerUid ?? ''),
          channelId: String(data.channelId ?? ''),
          encryptedRefreshToken: String(data.encryptedRefreshToken ?? ''),
          scopes: Array.isArray(data.scopes) ? data.scopes.map(String) : [],
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function upsertOAuthVaultEntry(params: {
  tenant: Tenant;
  channelId: string;
  rawOrSealedToken: string;
  scopes: string[];
  isUpdate?: boolean;
}): Promise<void> {
  const channelId = params.channelId.trim();
  if (!isValidIdentifier(channelId)) {
    throw new Error('Channel ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
  }
  const allowedScopeSet = new Set(STANDARD_YOUTUBE_SCOPES);
  const cleanScopes = Array.from(
    new Set(
      params.scopes
        .map((s) => s.trim().slice(0, MAX_ID_LENGTH))
        .filter((s) => allowedScopeSet.has(s)),
    ),
  ).slice(0, Math.min(MAX_SCOPES, STANDARD_YOUTUBE_SCOPES.length));

  if (cleanScopes.length === 0) {
    throw new Error('Select at least one authorized YouTube OAuth scope.');
  }
  if (params.rawOrSealedToken.trim().length < 8) {
    throw new Error('Refresh token payload must be at least 8 characters.');
  }

  const encryptedRefreshToken = await sealRefreshToken(params.rawOrSealedToken);
  const vaultId = channelId;
  const path = `tenants/${params.tenant.tenantId}/oauthVault/${vaultId}`;

  try {
    if (params.isUpdate) {
      await updateDoc(doc(db, 'tenants', params.tenant.tenantId, 'oauthVault', vaultId), {
        encryptedRefreshToken,
        scopes: cleanScopes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'tenants', params.tenant.tenantId, 'oauthVault', vaultId), {
        vaultId,
        tenantId: params.tenant.tenantId,
        ownerUid: params.tenant.ownerUid,
        channelId,
        encryptedRefreshToken,
        scopes: cleanScopes,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, params.isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteOAuthVaultEntry(tenantId: string, vaultId: string): Promise<void> {
  const path = `tenants/${tenantId}/oauthVault/${vaultId}`;
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, 'oauthVault', vaultId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeContentAssets(
  tenant: Tenant,
  viewerUid: string,
  onData: (assets: ContentAsset[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `tenants/${tenant.tenantId}/contentAssets`;
  const colRef = collection(db, 'tenants', tenant.tenantId, 'contentAssets');
  const q =
    isSuperAdmin() && tenant.ownerUid !== viewerUid
      ? query(colRef, orderBy('createdAt', 'desc'))
      : query(colRef, where('ownerUid', '==', viewerUid), orderBy('createdAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ContentAsset[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          assetId: String(data.assetId ?? d.id),
          tenantId: String(data.tenantId ?? tenant.tenantId),
          ownerUid: String(data.ownerUid ?? ''),
          channelId: String(data.channelId ?? ''),
          assetType: ASSET_TYPES.includes(data.assetType as AssetType)
            ? (data.assetType as AssetType)
            : 'SoundRecording',
          matchPolicy: MATCH_POLICIES.includes(data.matchPolicy as MatchPolicy)
            ? (data.matchPolicy as MatchPolicy)
            : 'Monetize',
          createdAt: toDate(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function createContentAsset(params: {
  tenant: Tenant;
  assetId: string;
  channelId: string;
  assetType: AssetType;
  matchPolicy: MatchPolicy;
}): Promise<void> {
  const assetId = params.assetId.trim();
  const channelId = params.channelId.trim();
  if (!isValidIdentifier(assetId)) {
    throw new Error('Asset ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
  }
  if (!isValidIdentifier(channelId)) {
    throw new Error('Channel ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
  }
  if (!ASSET_TYPES.includes(params.assetType)) {
    throw new Error('Invalid asset type.');
  }
  if (!MATCH_POLICIES.includes(params.matchPolicy)) {
    throw new Error('Invalid match policy.');
  }

  const path = `tenants/${params.tenant.tenantId}/contentAssets/${assetId}`;
  try {
    await setDoc(doc(db, 'tenants', params.tenant.tenantId, 'contentAssets', assetId), {
      assetId,
      tenantId: params.tenant.tenantId,
      ownerUid: params.tenant.ownerUid,
      channelId,
      assetType: params.assetType,
      matchPolicy: params.matchPolicy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContentAsset(params: {
  tenantId: string;
  assetId: string;
  matchPolicy: MatchPolicy;
  assetType?: AssetType;
}): Promise<void> {
  const path = `tenants/${params.tenantId}/contentAssets/${params.assetId}`;
  const updatePayload: { matchPolicy: MatchPolicy; assetType?: AssetType } = {
    matchPolicy: params.matchPolicy,
  };
  if (params.assetType) {
    updatePayload.assetType = params.assetType;
  }
  try {
    await updateDoc(doc(db, 'tenants', params.tenantId, 'contentAssets', params.assetId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContentAsset(tenantId: string, assetId: string): Promise<void> {
  const path = `tenants/${tenantId}/contentAssets/${assetId}`;
  try {
    await deleteDoc(doc(db, 'tenants', tenantId, 'contentAssets', assetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeQuotaLedger(
  tenant: Tenant,
  viewerUid: string,
  onData: (entries: QuotaAuditLedgerEntry[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `tenants/${tenant.tenantId}/quotaAuditLedger`;
  const colRef = collection(db, 'tenants', tenant.tenantId, 'quotaAuditLedger');
  const q =
    isSuperAdmin() && tenant.ownerUid !== viewerUid
      ? query(colRef, orderBy('executedAt', 'desc'))
      : query(colRef, where('ownerUid', '==', viewerUid), orderBy('executedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: QuotaAuditLedgerEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          ledgerId: String(data.ledgerId ?? d.id),
          tenantId: String(data.tenantId ?? tenant.tenantId),
          ownerUid: String(data.ownerUid ?? ''),
          channelId: String(data.channelId ?? ''),
          videoId: typeof data.videoId === 'string' ? data.videoId : undefined,
          operation: String(data.operation ?? ''),
          uploadBucketUnits: Number(data.uploadBucketUnits ?? 0),
          generalPoolUnits: Number(data.generalPoolUnits ?? 0),
          executedAt: toDate(data.executedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function recordQuotaOperation(params: {
  tenant: Tenant;
  channelId: string;
  videoId?: string;
  operation: string;
  uploadBucketUnits: number;
  generalPoolUnits: number;
}): Promise<void> {
  const channelId = params.channelId.trim();
  const operation = params.operation.trim().slice(0, MAX_OPERATION_LENGTH);
  const videoId = params.videoId?.trim();

  if (!isValidIdentifier(channelId)) {
    throw new Error('Channel ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
  }
  if (!operation || !Object.prototype.hasOwnProperty.call(YOUTUBE_OPERATION_COSTS, operation)) {
    throw new Error('Select a valid allowlisted YouTube API operation.');
  }
  if (videoId && !isValidIdentifier(videoId)) {
    throw new Error('Video ID must contain only alphanumeric characters, hyphens, or underscores.');
  }
  if (!Number.isInteger(params.uploadBucketUnits) || params.uploadBucketUnits < 0) {
    throw new Error('Upload bucket units must be a non-negative integer.');
  }
  if (!Number.isInteger(params.generalPoolUnits) || params.generalPoolUnits < 0) {
    throw new Error('General pool units must be a non-negative integer.');
  }
  if (params.uploadBucketUnits === 0 && params.generalPoolUnits === 0) {
    throw new Error('At least one quota bucket must be greater than zero.');
  }

  const ledgerId = generateShortId('ldg');
  const path = `tenants/${params.tenant.tenantId}/quotaAuditLedger/${ledgerId}`;
  const payload: Record<string, unknown> = {
    ledgerId,
    tenantId: params.tenant.tenantId,
    ownerUid: params.tenant.ownerUid,
    channelId,
    operation,
    uploadBucketUnits: params.uploadBucketUnits,
    generalPoolUnits: params.generalPoolUnits,
    executedAt: serverTimestamp(),
  };

  if (videoId) {
    payload.videoId = videoId;
  }

  try {
    await setDoc(doc(db, 'tenants', params.tenant.tenantId, 'quotaAuditLedger', ledgerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedDemoTenantWorkspace(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');

  const tenantId = generateShortId('ten');
  const tenantRef = doc(db, 'tenants', tenantId);

  try {
    // Create parent tenant first so Master Gate exists() passes for subcollection writes
    await setDoc(tenantRef, {
      tenantId,
      companyName: 'Meridian Rights & Audio Group',
      auditApproved: false,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });

    const batch = writeBatch(db);
    const channels = [
      {
        channelId: 'UC_MeridianAudioMain',
        scopes: [
          'https://www.googleapis.com/auth/youtubepartner',
          'https://www.googleapis.com/auth/youtube.readonly',
          'https://www.googleapis.com/auth/youtube.upload',
        ],
        token: 'sealed_v1_9f8e7d6c5b4a3210fedcba9876543210_m1n2',
      },
      {
        channelId: 'UC_MeridianLiveSessions',
        scopes: [
          'https://www.googleapis.com/auth/youtubepartner',
          'https://www.googleapis.com/auth/youtube.upload',
        ],
        token: 'sealed_v1_4a5b6c7d8e9f0123456789abcdef0123_l9v4',
      },
      {
        channelId: 'UC_MeridianFilmArchive',
        scopes: [
          'https://www.googleapis.com/auth/youtubepartner-channel-audit',
          'https://www.googleapis.com/auth/youtube.readonly',
        ],
        token: 'sealed_v1_7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f_f7a3',
      },
    ];

    for (const ch of channels) {
      batch.set(doc(db, 'tenants', tenantId, 'oauthVault', ch.channelId), {
        vaultId: ch.channelId,
        tenantId,
        ownerUid: user.uid,
        channelId: ch.channelId,
        encryptedRefreshToken: ch.token,
        scopes: ch.scopes,
        updatedAt: serverTimestamp(),
      });
    }

    const assets: Array<{
      assetId: string;
      channelId: string;
      assetType: AssetType;
      matchPolicy: MatchPolicy;
    }> = [
      {
        assetId: 'A_MRG_SR_88412',
        channelId: 'UC_MeridianAudioMain',
        assetType: 'SoundRecording',
        matchPolicy: 'Monetize',
      },
      {
        assetId: 'A_MRG_MV_88419',
        channelId: 'UC_MeridianAudioMain',
        assetType: 'MusicVideo',
        matchPolicy: 'Monetize',
      },
      {
        assetId: 'A_MRG_CP_30104',
        channelId: 'UC_MeridianAudioMain',
        assetType: 'Composition',
        matchPolicy: 'Track',
      },
      {
        assetId: 'A_MRG_MV_91022',
        channelId: 'UC_MeridianLiveSessions',
        assetType: 'MusicVideo',
        matchPolicy: 'Block',
      },
      {
        assetId: 'A_MRG_WF_44190',
        channelId: 'UC_MeridianFilmArchive',
        assetType: 'WebFilm',
        matchPolicy: 'Monetize',
      },
      {
        assetId: 'A_MRG_SR_55201',
        channelId: 'UC_MeridianLiveSessions',
        assetType: 'SoundRecording',
        matchPolicy: 'Track',
      },
    ];

    for (const asset of assets) {
      batch.set(doc(db, 'tenants', tenantId, 'contentAssets', asset.assetId), {
        assetId: asset.assetId,
        tenantId,
        ownerUid: user.uid,
        channelId: asset.channelId,
        assetType: asset.assetType,
        matchPolicy: asset.matchPolicy,
        createdAt: serverTimestamp(),
      });
    }

    const ledgerEntries = [
      {
        channelId: 'UC_MeridianAudioMain',
        videoId: 'v_x9K2mPqR10A',
        operation: 'videos.insert',
        uploadBucketUnits: 1600,
        generalPoolUnits: 0,
      },
      {
        channelId: 'UC_MeridianAudioMain',
        videoId: 'v_x9K2mPqR10A',
        operation: 'assets.insert',
        uploadBucketUnits: 0,
        generalPoolUnits: 50,
      },
      {
        channelId: 'UC_MeridianAudioMain',
        videoId: 'v_x9K2mPqR10A',
        operation: 'claims.insert',
        uploadBucketUnits: 0,
        generalPoolUnits: 50,
      },
      {
        channelId: 'UC_MeridianLiveSessions',
        videoId: 'v_L4nQ8wZp33B',
        operation: 'videos.insert',
        uploadBucketUnits: 1600,
        generalPoolUnits: 0,
      },
      {
        channelId: 'UC_MeridianLiveSessions',
        operation: 'search.list',
        uploadBucketUnits: 0,
        generalPoolUnits: 100,
      },
      {
        channelId: 'UC_MeridianFilmArchive',
        operation: 'channels.list',
        uploadBucketUnits: 0,
        generalPoolUnits: 1,
      },
    ];

    for (const entry of ledgerEntries) {
      const ledgerId = generateShortId('ldg');
      const data: Record<string, unknown> = {
        ledgerId,
        tenantId,
        ownerUid: user.uid,
        channelId: entry.channelId,
        operation: entry.operation,
        uploadBucketUnits: entry.uploadBucketUnits,
        generalPoolUnits: entry.generalPoolUnits,
        executedAt: serverTimestamp(),
      };
      if (entry.videoId) {
        data.videoId = entry.videoId;
      }
      batch.set(doc(db, 'tenants', tenantId, 'quotaAuditLedger', ledgerId), data);
    }

    await batch.commit();
    return tenantId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tenants/${tenantId}`);
  }
}
