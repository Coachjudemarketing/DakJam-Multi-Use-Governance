export type AssetType = 'SoundRecording' | 'MusicVideo' | 'Composition' | 'WebFilm';

export type MatchPolicy = 'Monetize' | 'Track' | 'Block';

export const ASSET_TYPES: AssetType[] = [
  'SoundRecording',
  'MusicVideo',
  'Composition',
  'WebFilm',
];

export const MATCH_POLICIES: MatchPolicy[] = ['Monetize', 'Track', 'Block'];

export const STANDARD_YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtubepartner',
  'https://www.googleapis.com/auth/youtubepartner-channel-audit',
  'https://www.googleapis.com/auth/youtube.force-ssl',
];

export const YOUTUBE_OPERATION_COSTS: Record<
  string,
  { uploadBucketUnits: number; generalPoolUnits: number; label: string }
> = {
  'videos.insert': {
    uploadBucketUnits: 1600,
    generalPoolUnits: 0,
    label: 'Video Upload (Upload Bucket)',
  },
  'assets.insert': {
    uploadBucketUnits: 0,
    generalPoolUnits: 50,
    label: 'Content ID Asset Registration',
  },
  'claims.insert': {
    uploadBucketUnits: 0,
    generalPoolUnits: 50,
    label: 'Content ID Claim Creation',
  },
  'ownership.update': {
    uploadBucketUnits: 0,
    generalPoolUnits: 50,
    label: 'Asset Ownership Update',
  },
  'policies.update': {
    uploadBucketUnits: 0,
    generalPoolUnits: 50,
    label: 'Match Policy Assignment',
  },
  'channels.list': {
    uploadBucketUnits: 0,
    generalPoolUnits: 1,
    label: 'Channel Metadata Sync',
  },
  'search.list': {
    uploadBucketUnits: 0,
    generalPoolUnits: 100,
    label: 'Catalog Reference Search',
  },
};

export const ADMIN_EMAIL = 'fernswamp3@gmail.com';
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const MAX_COMPANY_NAME_LENGTH = 255;
export const MAX_ID_LENGTH = 128;
export const MAX_TOKEN_LENGTH = 1024;
export const MAX_OPERATION_LENGTH = 64;
export const MAX_SCOPES = 15;

export interface Tenant {
  tenantId: string;
  companyName: string;
  auditApproved: boolean;
  ownerUid: string;
  createdAt: Date | null;
}

export interface OAuthVaultEntry {
  vaultId: string;
  tenantId: string;
  ownerUid: string;
  channelId: string;
  encryptedRefreshToken: string;
  scopes: string[];
  updatedAt: Date | null;
}

export interface ContentAsset {
  assetId: string;
  tenantId: string;
  ownerUid: string;
  channelId: string;
  assetType: AssetType;
  matchPolicy: MatchPolicy;
  createdAt: Date | null;
}

export interface QuotaAuditLedgerEntry {
  ledgerId: string;
  tenantId: string;
  ownerUid: string;
  channelId: string;
  videoId?: string;
  operation: string;
  uploadBucketUnits: number;
  generalPoolUnits: number;
  executedAt: Date | null;
}

export type ConsoleSection = 'overview' | 'assets' | 'vault' | 'ledger' | 'tenants';
