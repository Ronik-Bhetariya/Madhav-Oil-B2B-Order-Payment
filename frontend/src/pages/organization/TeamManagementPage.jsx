import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { UserPlus, Edit3, Power, Activity, KeyRound } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { hasPermission } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { formatDateTime } from '../../utils/date';

export const TeamManagementPage = () => {
  const { user: currentUser } = useAuth();
  const canManage = hasPermission(currentUser, 'canManageTeam');

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [saving, setSaving] = useState(false);

  const [activityTarget, setActivityTarget] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/users', {
        params: {
          page,
          limit: 10,
          search: search || undefined,
          isActive: statusFilter || undefined,
        },
      });
      setMembers(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const openEdit = (member) => {
    setEditTarget(member);
    setEditForm({
      name: member.name,
      email: member.email,
      phone: member.phone || '',
      password: '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
      };
      if (editForm.password) payload.password = editForm.password;
      await api.put(`/users/${editTarget._id}`, payload);
      toast.success('Team member updated');
      setEditTarget(null);
      fetchMembers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (member) => {
    try {
      await api.patch(`/users/${member._id}/status`, { isActive: !member.isActive });
      toast.success(`Member ${!member.isActive ? 'activated' : 'deactivated'}`);
      fetchMembers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const openActivity = async (member) => {
    setActivityTarget(member);
    setActivityLoading(true);
    try {
      const res = await api.get(`/users/${member._id}/activity`);
      setActivityLogs(res.data.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActivityLoading(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Team Member',
      render: (m) => (
        <div>
          <p className="font-semibold text-slate-900">{m.name}</p>
          <p className="text-xs text-slate-500">{m.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (m) => <span className="capitalize font-medium">{m.role.replace('_', ' ')}</span>,
    },
    {
      key: 'permissions',
      label: 'Granted Permissions',
      render: (m) => {
        if (m.role === 'customer_admin') {
          return <span className="text-xs font-semibold text-navy-700">Full Org Access</span>;
        }
        const count = Object.values(m.permissions || {}).filter(Boolean).length;
        return (
          <span className="px-2 py-0.5 text-xs font-medium rounded bg-slate-100 text-slate-700">
            {count} / 14 enabled
          </span>
        );
      },
    },
    {
      key: 'lastLogin',
      label: 'Last Active',
      render: (m) => <span className="text-xs text-slate-500">{formatDateTime(m.lastLoginAt)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (m) => <StatusBadge status={m.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (m) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openActivity(m)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-100"
          >
            <Activity className="w-3.5 h-3.5" /> Activity
          </button>
          {canManage && m.role === 'team_member' && (
            <>
              <button
                type="button"
                onClick={() => openEdit(m)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-100"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={() => handleToggleStatus(m)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border ${
                  m.isActive
                    ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {m.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage organization team members, status, and activity logs.
          </p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            <Link
              to="/team/permissions"
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg"
            >
              <KeyRound className="w-4 h-4" /> Permission Matrix
            </Link>
            <Link
              to="/team/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg"
            >
              <UserPlus className="w-4 h-4" /> Add Team Member
            </Link>
          </div>
        )}
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search team members by name or email..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(1);
            },
            options: [
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ],
          },
        ]}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={members}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
      />

      {/* Edit Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit ${editTarget?.name || ''}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={editForm.name}
              onChange={(e) => setEditForm((s) => ({ ...s, name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={editForm.email}
              onChange={(e) => setEditForm((s) => ({ ...s, email: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={editForm.phone}
              onChange={(e) => setEditForm((s) => ({ ...s, phone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reset Password (Optional)
            </label>
            <input
              type="password"
              minLength={8}
              placeholder="Leave blank to keep existing"
              value={editForm.password}
              onChange={(e) => setEditForm((s) => ({ ...s, password: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold bg-navy-800 text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Activity Modal */}
      <Modal
        open={Boolean(activityTarget)}
        onClose={() => setActivityTarget(null)}
        title={`User Activity — ${activityTarget?.name || ''}`}
        size="lg"
      >
        {activityLoading ? (
          <p className="text-sm text-slate-500">Loading audit trail...</p>
        ) : activityLogs.length === 0 ? (
          <p className="text-sm text-slate-500">No recorded activity yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {activityLogs.map((log) => (
              <div key={log._id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-900">{log.action}</p>
                  <p className="text-xs text-slate-500">
                    {log.entityType} {log.entityId ? `• ${log.entityId}` : ''}
                  </p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {formatDateTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
