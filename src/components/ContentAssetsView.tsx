import { useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import {
  ASSET_TYPES,
  MATCH_POLICIES,
  type AssetType,
  type ContentAsset,
  type MatchPolicy,
  type OAuthVaultEntry,
  type Tenant,
} from '../types/dakjam.ts';
import {
  createContentAsset,
  deleteContentAsset,
  generateShortId,
  isValidIdentifier,
  updateContentAsset,
} from '../lib/dakjamService.ts';

interface ContentAssetsViewProps {
  tenant: Tenant;
  assets: ContentAsset[];
  vaultEntries: OAuthVaultEntry[];
  loading: boolean;
  onError: (msg: string) => void;
}

const POLICY_TEXT_STYLES: Record<MatchPolicy, string> = {
  Monetize: 'text-emerald-700 font-medium',
  Track: 'text-amber-700 font-medium',
  Block: 'text-red-700 font-medium',
};

export function ContentAssetsView({
  tenant,
  assets,
  vaultEntries,
  loading,
  onError,
}: ContentAssetsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AssetType>('ALL');
  const [policyFilter, setPolicyFilter] = useState<'ALL' | MatchPolicy>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [assetId, setAssetId] = useState('');
  const [channelId, setChannelId] = useState('');
  const [assetType, setAssetType] = useState<AssetType>('SoundRecording');
  const [matchPolicy, setMatchPolicy] = useState<MatchPolicy>('Monetize');
  const [submitting, setSubmitting] = useState(false);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = assets.filter((item) => {
    if (typeFilter !== 'ALL' && item.assetType !== typeFilter) return false;
    if (policyFilter !== 'ALL' && item.matchPolicy !== policyFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        item.assetId.toLowerCase().includes(q) ||
        item.channelId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function openCreateModal() {
    setAssetId(generateShortId('A_CID').toUpperCase());
    setChannelId(vaultEntries[0]?.channelId || '');
    setAssetType('SoundRecording');
    setMatchPolicy('Monetize');
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidIdentifier(assetId.trim())) {
      onError('Asset ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
      return;
    }
    if (!isValidIdentifier(channelId.trim())) {
      onError('Channel ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
      return;
    }
    setSubmitting(true);
    try {
      await createContentAsset({
        tenant,
        assetId,
        channelId,
        assetType,
        matchPolicy,
      });
      setModalOpen(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to register asset.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePolicyChange(id: string, nextPolicy: MatchPolicy) {
    setBusyAssetId(id);
    try {
      await updateContentAsset({
        tenantId: tenant.tenantId,
        assetId: id,
        matchPolicy: nextPolicy,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update match policy.');
    } finally {
      setBusyAssetId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyAssetId(id);
    try {
      await deleteContentAsset(tenant.tenantId, id);
      setConfirmDeleteId(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete asset.');
    } finally {
      setBusyAssetId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Content Assets</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage Content ID asset types and automated match policies for {tenant.companyName}.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Register Asset
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by asset ID or channel ID..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTypeFilter('ALL')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                typeFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Types
            </button>
            {ASSET_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by match policy"
            value={policyFilter}
            onChange={(e) => setPolicyFilter(e.target.value as 'ALL' | MatchPolicy)}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">All Policies</option>
            {MATCH_POLICIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              {assets.length === 0
                ? 'No Content ID assets registered for this tenant'
                : 'No assets match your active filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {assets.length === 0
                ? 'Register SoundRecording, MusicVideo, Composition, or WebFilm assets to assign match policies.'
                : 'Try clearing the search query or switching asset type filters.'}
            </p>
            {assets.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Register First Asset
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Asset ID</th>
                  <th className="py-3 px-4">Channel ID</th>
                  <th className="py-3 px-4">Asset Type</th>
                  <th className="py-3 px-4">Match Policy</th>
                  <th className="py-3 px-4 text-right">Created</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => (
                  <tr key={item.assetId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900">
                      {item.assetId}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                      {item.channelId}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{item.assetType}</td>
                    <td className="py-2.5 px-4">
                      <select
                        aria-label={`Match policy for ${item.assetId}`}
                        value={item.matchPolicy}
                        disabled={busyAssetId === item.assetId}
                        onChange={(e) =>
                          handlePolicyChange(item.assetId, e.target.value as MatchPolicy)
                        }
                        className={`px-2 py-1 text-xs bg-transparent border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                          POLICY_TEXT_STYLES[item.matchPolicy]
                        }`}
                      >
                        {MATCH_POLICIES.map((p) => (
                          <option key={p} value={p} className="text-slate-900">
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {item.createdAt ? item.createdAt.toLocaleDateString() : 'Pending'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {confirmDeleteId === item.assetId ? (
                        <span className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyAssetId === item.assetId}
                            onClick={() => handleDelete(item.assetId)}
                            className="text-xs font-medium text-red-700 hover:text-red-800"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-slate-500 hover:text-slate-700"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.assetId)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                          aria-label={`Delete ${item.assetId}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">Register Content Asset</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Asset ID
                </label>
                <input
                  type="text"
                  required
                  maxLength={128}
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  placeholder="A_MRG_SR_10492"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Alphanumeric, hyphens, and underscores only (max 128).
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Channel ID
                </label>
                <input
                  type="text"
                  required
                  maxLength={128}
                  list="vault-channels-list"
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  placeholder="UC_ChannelIdentifier"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <datalist id="vault-channels-list">
                  {vaultEntries.map((v) => (
                    <option key={v.channelId} value={v.channelId} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Asset Type
                  </label>
                  <select
                    value={assetType}
                    onChange={(e) => setAssetType(e.target.value as AssetType)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {ASSET_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Match Policy
                  </label>
                  <select
                    value={matchPolicy}
                    onChange={(e) => setMatchPolicy(e.target.value as MatchPolicy)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {MATCH_POLICIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Saving...' : 'Save Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
