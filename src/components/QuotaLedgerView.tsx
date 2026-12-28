import { useState } from 'react';
import { Download, Plus, Search, X } from 'lucide-react';
import {
  YOUTUBE_OPERATION_COSTS,
  type OAuthVaultEntry,
  type QuotaAuditLedgerEntry,
  type Tenant,
} from '../types/dakjam.ts';
import {
  isValidIdentifier,
  recordQuotaOperation,
} from '../lib/dakjamService.ts';

interface QuotaLedgerViewProps {
  tenant: Tenant;
  entries: QuotaAuditLedgerEntry[];
  vaultEntries: OAuthVaultEntry[];
  loading: boolean;
  onError: (msg: string) => void;
}

export function QuotaLedgerView({
  tenant,
  entries,
  vaultEntries,
  loading,
  onError,
}: QuotaLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [bucketFilter, setBucketFilter] = useState<'ALL' | 'UPLOAD' | 'GENERAL'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [channelId, setChannelId] = useState('');
  const [videoId, setVideoId] = useState('');
  const [operation, setOperation] = useState('videos.insert');
  const [uploadUnits, setUploadUnits] = useState(1600);
  const [generalUnits, setGeneralUnits] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const totalUpload = entries.reduce((sum, e) => sum + e.uploadBucketUnits, 0);
  const totalGeneral = entries.reduce((sum, e) => sum + e.generalPoolUnits, 0);

  const filtered = entries.filter((item) => {
    if (bucketFilter === 'UPLOAD' && item.uploadBucketUnits === 0) return false;
    if (bucketFilter === 'GENERAL' && item.generalPoolUnits === 0) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        item.operation.toLowerCase().includes(q) ||
        item.channelId.toLowerCase().includes(q) ||
        (item.videoId ? item.videoId.toLowerCase().includes(q) : false)
      );
    }
    return true;
  });

  function openLogModal() {
    const defaultOp = 'videos.insert';
    setOperation(defaultOp);
    setUploadUnits(YOUTUBE_OPERATION_COSTS[defaultOp].uploadBucketUnits);
    setGeneralUnits(YOUTUBE_OPERATION_COSTS[defaultOp].generalPoolUnits);
    setChannelId(vaultEntries[0]?.channelId || '');
    setVideoId('');
    setModalOpen(true);
  }

  function handlePresetChange(nextOp: string) {
    setOperation(nextOp);
    const preset = YOUTUBE_OPERATION_COSTS[nextOp];
    if (preset) {
      setUploadUnits(preset.uploadBucketUnits);
      setGeneralUnits(preset.generalPoolUnits);
    }
  }

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidIdentifier(channelId.trim())) {
      onError('Channel ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
      return;
    }
    if (videoId.trim() && !isValidIdentifier(videoId.trim())) {
      onError('Video ID must be 1-128 alphanumeric, underscore, or hyphen characters.');
      return;
    }
    if (Number(uploadUnits) === 0 && Number(generalUnits) === 0) {
      onError('At least one quota bucket (Upload or General) must be greater than zero.');
      return;
    }
    setSubmitting(true);
    try {
      await recordQuotaOperation({
        tenant,
        channelId,
        videoId: videoId.trim() || undefined,
        operation,
        uploadBucketUnits: Number(uploadUnits),
        generalPoolUnits: Number(generalUnits),
      });
      setModalOpen(false);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to log quota operation.');
    } finally {
      setSubmitting(false);
    }
  }

  function sanitizeCsvCell(value: string): string {
    const str = String(value);
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replace(/"/g, '""')}"`;
  }

  function exportCsv() {
    const header = [
      'ledger_id',
      'tenant_id',
      'channel_id',
      'video_id',
      'operation',
      'upload_bucket_units',
      'general_pool_units',
      'executed_at',
    ];
    const rows = filtered.map((r) => [
      r.ledgerId,
      r.tenantId,
      r.channelId,
      r.videoId ?? '',
      r.operation,
      String(r.uploadBucketUnits),
      String(r.generalPoolUnits),
      r.executedAt ? r.executedAt.toISOString() : '',
    ]);
    const csvContent = [header, ...rows]
      .map((cols) => cols.map(sanitizeCsvCell).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `dakjam_quota_ledger_${tenant.tenantId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quota Audit Ledger</h1>
          <p className="mt-1 text-sm text-slate-600">
            Immutable split-bucket ledger separating upload quota from general API pool consumption.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={openLogModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Record Operation
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500">Ledger Entries</span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {entries.length}
          </p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500">Upload Bucket Total</span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {totalUpload.toLocaleString()} units
          </p>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500">General Pool Total</span>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {totalGeneral.toLocaleString()} units
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by operation, channel, or video ID..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setBucketFilter('ALL')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              bucketFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Operations
          </button>
          <button
            type="button"
            onClick={() => setBucketFilter('UPLOAD')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              bucketFilter === 'UPLOAD'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upload Bucket
          </button>
          <button
            type="button"
            onClick={() => setBucketFilter('GENERAL')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              bucketFilter === 'GENERAL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            General Pool
          </button>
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
              {entries.length === 0
                ? 'No quota audit entries recorded yet'
                : 'No entries match your filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Log API operations such as videos.insert, assets.insert, or claims.insert to track split-bucket quota consumption.
            </p>
            {entries.length === 0 && (
              <button
                type="button"
                onClick={openLogModal}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Record First Operation
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Executed At</th>
                  <th className="py-3 px-4">Operation</th>
                  <th className="py-3 px-4">Channel ID</th>
                  <th className="py-3 px-4">Video ID</th>
                  <th className="py-3 px-4 text-right">Upload Bucket</th>
                  <th className="py-3 px-4 text-right">General Pool</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((entry) => (
                  <tr key={entry.ledgerId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {entry.executedAt
                        ? `${entry.executedAt.toLocaleDateString()} ${entry.executedAt.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Pending'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900">
                      {entry.operation}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                      {entry.channelId}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                      {entry.videoId || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-800">
                      {entry.uploadBucketUnits.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-800">
                      {entry.generalPoolUnits.toLocaleString()}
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
              <h2 className="text-lg font-semibold text-slate-900">Record Quota Operation</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecord} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  API Operation
                </label>
                <select
                  value={operation}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {Object.entries(YOUTUBE_OPERATION_COSTS).map(([op, info]) => (
                    <option key={op} value={op}>
                      {op} — {info.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Channel ID
                </label>
                <input
                  type="text"
                  required
                  maxLength={128}
                  list="ledger-channels-list"
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  placeholder="UC_ChannelIdentifier"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <datalist id="ledger-channels-list">
                  {vaultEntries.map((v) => (
                    <option key={v.channelId} value={v.channelId} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Video ID (Optional)
                </label>
                <input
                  type="text"
                  maxLength={128}
                  value={videoId}
                  onChange={(e) => setVideoId(e.target.value)}
                  placeholder="v_dQw4w9WgXcQ"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Upload Bucket Units
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    required
                    value={uploadUnits}
                    onChange={(e) => setUploadUnits(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    General Pool Units
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    required
                    value={generalUnits}
                    onChange={(e) => setGeneralUnits(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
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
                  {submitting ? 'Recording...' : 'Append to Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
