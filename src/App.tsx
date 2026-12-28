import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  Building2,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate.tsx';
import { ContentAssetsView } from './components/ContentAssetsView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OAuthVaultView } from './components/OAuthVaultView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { QuotaLedgerView } from './components/QuotaLedgerView.tsx';
import { TenantsView } from './components/TenantsView.tsx';
import {
  createTenant,
  seedDemoTenantWorkspace,
  subscribeContentAssets,
  subscribeOAuthVault,
  subscribeQuotaLedger,
  subscribeTenants,
} from './lib/dakjamService.ts';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import type {
  ConsoleSection,
  ContentAsset,
  OAuthVaultEntry,
  QuotaAuditLedgerEntry,
  Tenant,
} from './types/dakjam.ts';

const NAV_ITEMS: Array<{ id: ConsoleSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'assets', label: 'Content Assets', icon: Layers },
  { id: 'vault', label: 'OAuth Vault', icon: KeyRound },
  { id: 'ledger', label: 'Quota Audit Ledger', icon: Activity },
  { id: 'tenants', label: 'Tenants', icon: Building2 },
];

function DakjamConsole() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [section, setSection] = useState<ConsoleSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantsLoading, setTenantsLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);

  const [vaultEntries, setVaultEntries] = useState<OAuthVaultEntry[]>([]);
  const [assets, setAssets] = useState<ContentAsset[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<QuotaAuditLedgerEntry[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setTenants([]);
        setActiveTenantId(null);
        setVaultEntries([]);
        setAssets([]);
        setLedgerEntries([]);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    setTenantsLoading(true);
    const unsub = subscribeTenants(
      user.uid,
      (items) => {
        setTenants(items);
        setTenantsLoading(false);
        setActiveTenantId((prev) => {
          if (prev && items.some((t) => t.tenantId === prev)) return prev;
          return items[0]?.tenantId ?? null;
        });
      },
      (err) => {
        setErrorBanner(err.message);
        setTenantsLoading(false);
      },
    );
    return unsub;
  }, [authReady, user]);

  const activeTenant = tenants.find((t) => t.tenantId === activeTenantId) ?? null;

  useEffect(() => {
    if (!authReady || !user || !activeTenant) {
      setVaultEntries([]);
      setAssets([]);
      setLedgerEntries([]);
      return;
    }

    setWorkspaceLoading(true);
    let resolvedCount = 0;
    const markResolved = () => {
      resolvedCount += 1;
      if (resolvedCount >= 3) {
        setWorkspaceLoading(false);
      }
    };

    const unsubVault = subscribeOAuthVault(
      activeTenant,
      user.uid,
      (items) => {
        setVaultEntries(items);
        markResolved();
      },
      (err) => {
        setErrorBanner(err.message);
        markResolved();
      },
    );

    const unsubAssets = subscribeContentAssets(
      activeTenant,
      user.uid,
      (items) => {
        setAssets(items);
        markResolved();
      },
      (err) => {
        setErrorBanner(err.message);
        markResolved();
      },
    );

    const unsubLedger = subscribeQuotaLedger(
      activeTenant,
      user.uid,
      (items) => {
        setLedgerEntries(items);
        markResolved();
      },
      (err) => {
        setErrorBanner(err.message);
        markResolved();
      },
    );

    return () => {
      unsubVault();
      unsubAssets();
      unsubLedger();
    };
  }, [authReady, user, activeTenant?.tenantId, activeTenant?.ownerUid]);

  async function handleSignIn() {
    setSigningIn(true);
    setErrorBanner(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut(auth);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Sign out failed.');
    }
  }

  async function handleCreateFirstTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!newCompanyName.trim()) return;
    setCreatingWorkspace(true);
    setErrorBanner(null);
    try {
      const id = await createTenant(newCompanyName);
      setNewCompanyName('');
      setActiveTenantId(id);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to create tenant.');
    } finally {
      setCreatingWorkspace(false);
    }
  }

  async function handleSeedSampleWorkspace() {
    setCreatingWorkspace(true);
    setErrorBanner(null);
    try {
      const id = await seedDemoTenantWorkspace();
      setActiveTenantId(id);
      setSection('overview');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load sample workspace.');
    } finally {
      setCreatingWorkspace(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <span className="text-sm text-slate-500">Initializing Dakjam console...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onSignIn={handleSignIn}
        signingIn={signingIn}
        error={errorBanner}
      />
    );
  }

  const activeSectionLabel =
    NAV_ITEMS.find((item) => item.id === section)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="h-16 px-6 flex items-center border-b border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Dakjam
          </span>
        </div>

        <div className="p-4 border-b border-slate-800">
          <label
            htmlFor="desktop-tenant-select"
            className="block text-[11px] font-medium text-slate-400 mb-1.5"
          >
            Active Tenant
          </label>
          <select
            id="desktop-tenant-select"
            value={activeTenantId ?? ''}
            disabled={tenants.length === 0}
            onChange={(e) => setActiveTenantId(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium bg-slate-800 border border-slate-700 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
          >
            {tenants.length === 0 ? (
              <option value="">No tenant selected</option>
            ) : (
              tenants.map((t) => (
                <option key={t.tenantId} value={t.tenantId}>
                  {t.companyName}
                </option>
              ))
            )}
          </select>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {user.displayName || 'Workspace Operator'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-slate-900 text-slate-100 flex flex-col h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-lg font-bold text-white">Dakjam</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-800">
              <select
                aria-label="Active Tenant"
                value={activeTenantId ?? ''}
                disabled={tenants.length === 0}
                onChange={(e) => setActiveTenantId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-800 border border-slate-700 text-white rounded-lg"
              >
                {tenants.length === 0 ? (
                  <option value="">No tenant selected</option>
                ) : (
                  tenants.map((t) => (
                    <option key={t.tenantId} value={t.tenantId}>
                      {t.companyName}
                    </option>
                  ))
                )}
              </select>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500">Dakjam</span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="text-slate-600 truncate max-w-[180px]">
                {activeTenant ? activeTenant.companyName : 'Onboarding'}
              </span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="font-medium text-slate-900 whitespace-nowrap">
                {activeSectionLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSection('tenants')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Switch or Create Tenant
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {errorBanner && (
            <div className="mb-6 px-4 py-3 rounded-lg border border-red-200 bg-red-50 flex items-center justify-between gap-4">
              <p className="text-sm text-red-700">{errorBanner}</p>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {tenantsLoading ? (
            <div className="space-y-4">
              <div className="h-12 w-64 bg-slate-200 rounded animate-pulse" />
              <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : !activeTenant ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl mx-auto mt-8">
              <h1 className="text-xl font-bold text-slate-900">
                Create your first Dakjam tenant workspace
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Each tenant isolates its own YouTube OAuth channel credentials, Content ID asset registry, and split-bucket quota audit ledger.
              </p>

              <form onSubmit={handleCreateFirstTenant} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Company / Label Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    placeholder="Meridian Rights & Audio Group"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={creatingWorkspace}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
                  >
                    {creatingWorkspace ? 'Creating...' : 'Create Tenant Workspace'}
                  </button>
                  <button
                    type="button"
                    disabled={creatingWorkspace}
                    onClick={handleSeedSampleWorkspace}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors"
                  >
                    Load Sample Workspace
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <OverviewView
                  tenant={activeTenant}
                  assets={assets}
                  vaultEntries={vaultEntries}
                  ledgerEntries={ledgerEntries}
                  loading={workspaceLoading}
                  onNavigate={setSection}
                />
              )}
              {section === 'assets' && (
                <ContentAssetsView
                  tenant={activeTenant}
                  assets={assets}
                  vaultEntries={vaultEntries}
                  loading={workspaceLoading}
                  onError={setErrorBanner}
                />
              )}
              {section === 'vault' && (
                <OAuthVaultView
                  tenant={activeTenant}
                  entries={vaultEntries}
                  loading={workspaceLoading}
                  onError={setErrorBanner}
                />
              )}
              {section === 'ledger' && (
                <QuotaLedgerView
                  tenant={activeTenant}
                  entries={ledgerEntries}
                  vaultEntries={vaultEntries}
                  loading={workspaceLoading}
                  onError={setErrorBanner}
                />
              )}
              {section === 'tenants' && (
                <TenantsView
                  tenants={tenants}
                  activeTenantId={activeTenantId}
                  onSelectTenant={(id) => {
                    setActiveTenantId(id);
                    setSection('overview');
                  }}
                  onError={setErrorBanner}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DakjamConsole />
    </ErrorBoundary>
  );
}
