import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { UserPlus, Power } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { formatDateTime } from '../../utils/date';

export const AllUsersPage = () => {
  const [users, setUsers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'customer_admin',
    organizationId: '',
  });

  useEffect(() => {
    api
      .get('/organizations', { params: { limit: 100 } })
      .then((res) => setOrgs(res.data.data || []))
      .catch(() => {});
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/users', {
        params: {
          page,
          limit: 12,
          search: search || undefined,
          organizationId: orgFilter || undefined,
          role: roleFilter || undefined,
        },
      });
      setUsers(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, orgFilter, roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleStatus = async (user) => {
    try {
      await api.patch(`/users/${user._id}/status`, { isActive: !user.isActive });
      toast.success(`User ${!user.isActive ? 'activated' : 'deactivated'}`);
      fetchUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/users', newUser);
      toast.success('Organization user created');
      setModalOpen(false);
      setNewUser({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: 'customer_admin',
        organizationId: '',
      });
      fetchUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      render: (u) => (
        <div>
          <p className="font-semibold text-slate-900">{u.name}</p>
          <p className="text-xs text-slate-500">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'org',
      label: 'Organization',
      render: (u) =>
        u.organizationId ? (
          <div>
            <p className="text-slate-800">{u.organizationId.name}</p>
            <p className="text-xs font-mono text-slate-500">{u.organizationId.organizationCode}</p>
          </div>
        ) : (
          <span className="text-xs font-semibold text-navy-700">Platform Global</span>
        ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (u) => <span className="capitalize font-medium">{u.role.replace('_', ' ')}</span>,
    },
    {
      key: 'lastLogin',
      label: 'Last Login',
      render: (u) => <span className="text-xs text-slate-500">{formatDateTime(u.lastLoginAt)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (u) => <StatusBadge status={u.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (u) =>
        u.role !== 'platform_admin' ? (
          <button
            type="button"
            onClick={() => handleToggleStatus(u)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border ${
              u.isActive
                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {u.isActive ? 'Deactivate' : 'Activate'}
          </button>
        ) : (
          <span className="text-xs text-slate-400">Protected</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Platform Users</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            View and manage users across all customer organizations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg"
        >
          <UserPlus className="w-4 h-4" /> Create Organization User
        </button>
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by name, email, or phone..."
        filters={[
          {
            key: 'org',
            label: 'Organization',
            value: orgFilter,
            onChange: (v) => {
              setOrgFilter(v);
              setPage(1);
            },
            options: orgs.map((o) => ({ value: o._id, label: o.name })),
          },
          {
            key: 'role',
            label: 'Role',
            value: roleFilter,
            onChange: (v) => {
              setRoleFilter(v);
              setPage(1);
            },
            options: [
              { value: 'platform_admin', label: 'Platform Admin' },
              { value: 'customer_admin', label: 'Customer Admin' },
              { value: 'team_member', label: 'Team Member' },
            ],
          },
        ]}
        onReset={() => {
          setSearch('');
          setOrgFilter('');
          setRoleFilter('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Organization User">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Organization *</label>
            <select
              required
              value={newUser.organizationId}
              onChange={(e) => setNewUser((s) => ({ ...s, organizationId: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">Select organization...</option>
              {orgs.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.name} ({o.organizationCode})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={newUser.name}
                onChange={(e) => setNewUser((s) => ({ ...s, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role *</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser((s) => ({ ...s, role: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="customer_admin">Customer Admin</option>
                <option value="team_member">Team Member</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
            <input
              type="email"
              required
              value={newUser.email}
              onChange={(e) => setNewUser((s) => ({ ...s, email: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser((s) => ({ ...s, password: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={newUser.phone}
                onChange={(e) => setNewUser((s) => ({ ...s, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-sm font-semibold bg-navy-800 text-white rounded-lg"
            >
              {creating ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
