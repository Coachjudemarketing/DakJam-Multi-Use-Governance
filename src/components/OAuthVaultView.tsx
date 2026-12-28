import { useState } from 'react';
import { KeyRound, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import {
  STANDARD_YOUTUBE_SCOPES,
  type OAuthVaultEntry,
  type Tenant,
} from '../types/dakjam.ts';
import {
  deleteOAuthVaultEntry,
  isValidIdentifier,
  upsertOAuthVaultEntry,
} from '../lib/dakjamService.ts';

interface OAuthVaultViewProps {
  tenant: Tenant;
  entries: OAuthVaultEntry[];
  loading: boolean;
  onError: (msg: string) => void;
}

export function OAuthVaultView({
  tenant,
  entries,
  loading,
  onError,
}: OAuthVaultViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<OAuthVaultEntry | null>(null);

  const [channelId, setChannelId] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    STANDARD_YOUTUBE_SCOPES[0],
    STANDARD_YOUTUBE_SCOPES[2],
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function openNewModal() {
    setEditingEntry(null);
    setChannelId('');
    setTokenInput('');
    setSelectedScopes([STANDARD_YOUTUBE_SCOPES[0], STANDARD_YOUTUBE_SCOPES[2]]);
    setModalOpen(true);
  }

  function openRotateModal(entry: OAuthVaultEntry) {
    setEditingEntry(entry);
    setChannelId(entry.channelId);
    setTokenInput('');
    setSelectedScopes(entry.scopes.length ? entry.scopes : [STANDARD_YOUTUBE_SCOPES[0]]);
    setModalOpen(true);
  }

  function toggleScope(scope: string) {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidIdentifier(channelId.trim())) {
      onError('Channel ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
      return;
    }
    if (tokenInput.trim().length < 8) {
      onError('Refresh token payload must be at least 8 characters.');
      return;
    }
    if (selectedScopes.length === 0) {
      onError('Select at least one OAuth scope.');
      return;
    }
    setSubmitting(true);
    try {
      await upsertOAuthVaultEntry({
        tenant,
        channelId,
        rawOrSealedToken: tokenInput,
        scopes: selectedScopes,
        isUpdate: Boolean(editingEntry),
      });
      setModalOpen(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save OAuth vault entry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(vaultId: string) {
    setBusyId(vaultId);
    try {
      await deleteOAuthVaultEntry(tenant.tenantId, vaultId);
      setConfirmDeleteId(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to revoke channel entry.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">OAuth Channel Vault</h1>
          <p className="mt-1 text-sm text-slate-600">
            Unique channel-to-tenant credential bindings and authorized scopes for {tenant.companyName}.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Connect Channel
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center">
            <KeyRound className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-800">
              No channels connected to this tenant vault
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              Bind a YouTube Channel ID with its sealed refresh token and granted OAuth scopes. Tokens are sealed before storage.
            </p>
            <button
              type="button"
              onClick={openNewModal}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Connect First Channel
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {entries.map((entry) => (
              <div
                key={entry.vaultId}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-slate-900">
                      {entry.channelId}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      /
                    </span>
                    <span className="font-mono text-xs text-slate-500 truncate max-w-xs">
                      {entry.encryptedRefreshToken.slice(0, 22)}...
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                    {entry.scopes.map((scope, idx) => (
                      <span key={scope} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
                        <span className="font-mono text-[11px] text-slate-600">
                          {scope.replace('https://www.googleapis.com/auth/', '')}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    Updated {entry.updatedAt ? entry.updatedAt.toLocaleDateString() : 'Pending'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openRotateModal(entry)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Rotate Token
                  </button>
                  {confirmDeleteId === entry.vaultId ? (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === entry.vaultId}
                        onClick={() => handleRevoke(entry.vaultId)}
                        className="text-xs font-medium text-red-700 hover:text-red-800"
                      >
                        Confirm Revoke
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
                      onClick={() => setConfirmDeleteId(entry.vaultId)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                      aria-label={`Revoke ${entry.channelId}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingEntry ? `Rotate Credential · ${editingEntry.channelId}` : 'Connect Channel to Vault'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  YouTube Channel ID
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingEntry)}
                  maxLength={128}
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  placeholder="UC_ChannelIdentifier"
                  className="w-full px-3 py-2 text-sm font-mono bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Refresh Token Payload (Sealed Client-Side Before Persistence)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={1024}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Enter refresh token or sealed ciphertext..."
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Authorized OAuth Scopes
                </span>
                <div className="space-y-2 border border-slate-200 rounded-lg p-3 bg-slate-50">
                  {STANDARD_YOUTUBE_SCOPES.map((scope) => (
                    <label
                      key={scope}
                      className="flex items-center gap-2.5 text-xs font-mono text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedScopes.includes(scope)}
                        onChange={() => toggleScope(scope)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <span>{scope.replace('https://www.googleapis.com/auth/', '')}</span>
                    </label>
                  ))}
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
                  {submitting ? 'Sealing & Saving...' : editingEntry ? 'Rotate Key' : 'Save Channel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
