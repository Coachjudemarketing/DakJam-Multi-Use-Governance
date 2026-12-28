import { ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import type {
  ConsoleSection,
  ContentAsset,
  OAuthVaultEntry,
  QuotaAuditLedgerEntry,
  Tenant,
} from '../types/dakjam.ts';

interface OverviewViewProps {
  tenant: Tenant;
  assets: ContentAsset[];
  vaultEntries: OAuthVaultEntry[];
  ledgerEntries: QuotaAuditLedgerEntry[];
  loading: boolean;
  onNavigate: (section: ConsoleSection) => void;
  onQuickSeed?: () => void;
}

const DAILY_UPLOAD_BUDGET = 16000;
const DAILY_GENERAL_BUDGET = 10000;

export function OverviewView({
  tenant,
  assets,
  vaultEntries,
  ledgerEntries,
  loading,
  onNavigate,
}: OverviewViewProps) {
  const totalUploadUnits = ledgerEntries.reduce((sum, e) => sum + e.uploadBucketUnits, 0);
  const totalGeneralUnits = ledgerEntries.reduce((sum, e) => sum + e.generalPoolUnits, 0);

  const monetizeCount = assets.filter((a) => a.matchPolicy === 'Monetize').length;
  const trackCount = assets.filter((a) => a.matchPolicy === 'Track').length;
  const blockCount = assets.filter((a) => a.matchPolicy === 'Block').length;

  const uniqueScopes = new Set(vaultEntries.flatMap((v) => v.scopes));

  const uploadPct = Math.min(100, Math.round((totalUploadUnits / DAILY_UPLOAD_BUDGET) * 100));
  const generalPct = Math.min(100, Math.round((totalGeneralUnits / DAILY_GENERAL_BUDGET) * 100));

  const assetTypeBreakdown = [
    { label: 'SoundRecording', count: assets.filter((a) => a.assetType === 'SoundRecording').length },
    { label: 'MusicVideo', count: assets.filter((a) => a.assetType === 'MusicVideo').length },
    { label: 'Composition', count: assets.filter((a) => a.assetType === 'Composition').length },
    { label: 'WebFilm', count: assets.filter((a) => a.assetType === 'WebFilm').length },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{tenant.companyName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono">{tenant.tenantId}</span>
            <span aria-hidden="true">·</span>
            {tenant.auditApproved ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Audit Approved
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                <Clock className="w-3.5 h-3.5" />
                Pending Audit Approval
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>{vaultEntries.length} vaulted channels</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tenants')}
          className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          Manage Tenant Settings
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Registered Content Assets</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {assets.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {monetizeCount} Monetize · {trackCount} Track · {blockCount} Block
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">OAuth Vault Channels</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {vaultEntries.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {uniqueScopes.size} distinct OAuth scopes active
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Upload Bucket Units</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {totalUploadUnits.toLocaleString()}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {uploadPct}% of {DAILY_UPLOAD_BUDGET.toLocaleString()} reference bucket
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">General Pool Units</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {totalGeneralUnits.toLocaleString()}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {generalPct}% of {DAILY_GENERAL_BUDGET.toLocaleString()} reference pool
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Quota &amp; Catalog Breakdown</h2>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Open Ledger
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">Upload Bucket Consumption</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {totalUploadUnits.toLocaleString()} / {DAILY_UPLOAD_BUDGET.toLocaleString()}
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-900 transition-all duration-200"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">General Pool Consumption</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {totalGeneralUnits.toLocaleString()} / {DAILY_GENERAL_BUDGET.toLocaleString()}
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${generalPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs font-medium text-slate-500 mb-3">Assets by Classification</h3>
            <div className="space-y-2.5">
              {assetTypeBreakdown.map((item) => {
                const pct = assets.length > 0 ? Math.round((item.count / assets.length) * 100) : 0;
                return (
                  <div key={item.label} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 font-medium">{item.label}</span>
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-slate-700" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right font-mono tabular-nums text-slate-600">
                        {item.count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent Quota Audit Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              View All ({ledgerEntries.length})
            </button>
          </div>

          {ledgerEntries.length === 0 ? (
            <div className="p-10 text-center my-auto">
              <p className="text-sm font-medium text-slate-700">No quota operations recorded yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Record YouTube API calls in the Quota Audit Ledger to monitor bucket usage.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('ledger')}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Log Quota Operation
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-4">Operation</th>
                    <th className="py-2.5 px-4">Channel</th>
                    <th className="py-2.5 px-4 text-right">Upload</th>
                    <th className="py-2.5 px-4 text-right">General</th>
                    <th className="py-2.5 px-4 text-right">Executed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {ledgerEntries.slice(0, 6).map((entry) => (
                    <tr key={entry.ledgerId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900 font-medium">
                        {entry.operation}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 truncate max-w-[160px]">
                        {entry.channelId}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {entry.uploadBucketUnits.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {entry.generalPoolUnits.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                        {entry.executedAt
                          ? entry.executedAt.toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
