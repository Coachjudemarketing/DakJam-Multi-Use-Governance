import { KeyRound, ShieldCheck, Layers, BarChart3 } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export function AuthGate({ onSignIn, signingIn, error }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-6 py-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Dakjam
        </span>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium tracking-wide text-blue-700">
            Multi-Tenant Rights &amp; Quota Governance
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
            Content ID policy, channel credentials, and API quota in one isolated ledger.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Manage multi-tenant YouTube Content ID registrations, sealed OAuth refresh tokens, and split-bucket upload versus general pool quota accounting with strict per-tenant isolation.
          </p>

          {error && (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {signingIn ? 'Connecting Account...' : 'Continue with Google Workspace'}
            </button>
            <span className="text-xs text-slate-500">
              Verified Google account required for tenant isolation
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          <div className="p-5 flex items-start gap-3.5">
            <ShieldCheck className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Tenant Isolation &amp; Audit Gate</h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Every tenant workspace enforces owner-scoped access and tracks formal compliance audit approval.
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-3.5">
            <KeyRound className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Channel OAuth Vault</h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Unique channel-to-tenant credential bindings with sealed refresh token payloads and explicit scope lists.
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-3.5">
            <Layers className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Content ID Asset Registry</h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Track SoundRecording, MusicVideo, Composition, and WebFilm assets across Monetize, Track, and Block policies.
              </p>
            </div>
          </div>

          <div className="p-5 flex items-start gap-3.5">
            <BarChart3 className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Split-Bucket Quota Ledger</h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Immutable operation log separating Upload Bucket units from General API Pool consumption.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
        <span>Dakjam Governance Console</span>
        <span>Tenant-isolated rights &amp; quota tracking</span>
      </footer>
    </div>
  );
}
