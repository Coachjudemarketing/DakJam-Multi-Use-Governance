import { useState } from 'react';
import { Check, CheckCircle2, Clock, Edit2, Plus, Trash2, X } from 'lucide-react';
import type { Tenant } from '../types/dakjam.ts';
import {
  createTenant,
  deleteTenant,
  isSuperAdmin,
  setTenantAuditApproval,
  updateTenantCompanyName,
} from '../lib/dakjamService.ts';

interface TenantsViewProps {
  tenants: Tenant[];
  activeTenantId: string | null;
  onSelectTenant: (tenantId: string) => void;
  onError: (msg: string) => void;
}

export function TenantsView({
  tenants,
  activeTenantId,
  onSelectTenant,
  onError,
}: TenantsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const adminUser = isSuperAdmin();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) return;
    setSubmitting(true);
    try {
      const id = await createTenant(companyName);
      setCompanyName('');
      setModalOpen(false);
      onSelectTenant(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create tenant.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRename(tenantId: string) {
    if (!editingName.trim()) return;
    setBusyId(tenantId);
    try {
      await updateTenantCompanyName(tenantId, editingName);
      setEditingId(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to rename tenant.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleAudit(tenant: Tenant) {
    setBusyId(tenant.tenantId);
    try {
      await setTenantAuditApproval(tenant.tenantId, !tenant.auditApproved);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update audit status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(tenantId: string) {
    setBusyId(tenantId);
    try {
      await deleteTenant(tenantId);
      setConfirmDeleteId(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete tenant.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tenants &amp; Compliance
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Isolated organization workspaces and compliance audit approval status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Tenant
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {tenants.map((tenant) => {
          const isActive = tenant.tenantId === activeTenantId;
          const isEditing = editingId === tenant.tenantId;

          return (
            <div
              key={tenant.tenantId}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="space-y-1 min-w-0 flex-1">
                {isEditing ? (
                  <div className="flex items-center gap-2 max-w-md">
                    <input
                      type="text"
                      maxLength={255}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="button"
                      disabled={busyId === tenant.tenantId}
                      onClick={() => handleRename(tenant.tenantId)}
                      className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                      aria-label="Save company name"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 text-slate-500 hover:bg-slate-100 rounded"
                      aria-label="Cancel rename"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-semibold text-slate-900 truncate">
                      {tenant.companyName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(tenant.tenantId);
                        setEditingName(tenant.companyName);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded"
                      aria-label={`Rename ${tenant.companyName}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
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
                  <span className="font-mono tabular-nums">
                    Created {tenant.createdAt ? tenant.createdAt.toLocaleDateString() : 'Pending'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {adminUser && (
                  <button
                    type="button"
                    disabled={busyId === tenant.tenantId}
                    onClick={() => handleToggleAudit(tenant)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      tenant.auditApproved
                        ? 'border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100'
                        : 'border-emerald-200 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                    }`}
                  >
                    {tenant.auditApproved ? 'Revoke Audit Approval' : 'Approve Audit'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelectTenant(tenant.tenantId)}
                  disabled={isActive}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {isActive ? 'Active Workspace' : 'Switch Workspace'}
                </button>

                {(adminUser || !tenant.auditApproved) && (
                  confirmDeleteId === tenant.tenantId ? (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === tenant.tenantId}
                        onClick={() => handleDelete(tenant.tenantId)}
                        className="text-xs font-medium text-red-700 hover:text-red-800"
                      >
                        Confirm Delete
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
                      onClick={() => setConfirmDeleteId(tenant.tenantId)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                      aria-label={`Delete ${tenant.companyName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">Create Tenant Workspace</h2>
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
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Rights Management Ltd."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <p className="mt-1 text-xs text-slate-500">
                  New tenants initialize with audit approval set to pending until reviewed by compliance.
                </p>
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
                  {submitting ? 'Creating...' : 'Create Tenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
