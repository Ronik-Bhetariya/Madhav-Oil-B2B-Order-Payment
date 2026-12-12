import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { UserPlus, Power } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { SIMPLE_PERMISSIONS, simpleFromFlags } from '../../utils/permissions';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';

const emptySimple = { placeOrders: false, manageInvoices: false, recordPayments: false };

const PermissionToggles = ({ value, onChange }) => (
  <div className="space-y-3">
    {SIMPLE_PERMISSIONS.map((p) => (
      <label
        key={p.key}
        className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50"
      >
        <input
          type="checkbox"
          className="mt-1 rounded border-slate-300 text-brand-orange focus:ring-brand-orange"
          checked={Boolean(value[p.key])}
          onChange={() => onChange({ ...value, [p.key]: !value[p.key] })}
        />
        <span>
          <span className="block text-sm font-semibold text-navy-900">{p.label}</span>
          <span className="block text-xs text-slate-500">{p.desc}</span>
        </span>
      </label>
    ))}
  </div>
);

const chips = (member) => {
  if (member.role === 'customer_admin') return ['Full access'];
  const s = simpleFromFlags(member.permissions);
  return SIMPLE_PERMISSIONS.filter((p) => s[p.key]).map((p) => p.label);
};

export const TeamPage = () => {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [simple, setSimple] = useState(emptySimple);
  const [permTarget, setPermTarget] = useState(null);
  const [permDraft, setPermDraft] = useState(emptySimple);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/users', { params: { limit: 100 } });
      setMembers(res.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/users', { ...form, role: 'team_member', simplePermissions: simple });
      toast.success(`${form.name} added`);
      setAddOpen(false);
      setForm({ name: '', email: '', password: '', phone: '' });
      setSimple(emptySimple);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const savePerms = async () => {
    if (!permTarget) return;
    setSaving(true);
    try {
      await api.patch(`/users/${permTarget._id}/permissions`, { simplePermissions: permDraft });
      toast.success(`Access updated for ${permTarget.name}`);
      setPermTarget(null);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member) => {
    try {
      await api.patch(`/users/${member._id}/status`, { isActive: !member.isActive });
      toast.success(member.isActive ? 'Deactivated' : 'Activated');
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Team</h1>
          <p className="text-sm text-slate-500">Add people and choose what they can do.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setAddOpen(true)}>
          <UserPlus className="w-4 h-4" /> Add member
        </button>
      </div>

      <DataTable
        columns={[
          {
            key: 'name',
            label: 'Person',
            render: (m) => (
              <div>
                <p className="font-semibold text-navy-900">{m.name}</p>
                <p className="text-xs text-slate-500">{m.email}</p>
              </div>
            ),
          },
          {
            key: 'role',
            label: 'Role',
            render: (m) => <span className="capitalize text-sm">{m.role.replaceAll('_', ' ')}</span>,
          },
          {
            key: 'access',
            label: 'Can',
            render: (m) => (
              <div className="flex flex-wrap gap-1">
                {chips(m).length === 0 ? (
                  <span className="text-xs text-slate-400">No actions</span>
                ) : (
                  chips(m).map((c) => (
                    <span
                      key={c}
                      className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-navy-50 text-navy-700"
                    >
                      {c}
                    </span>
                  ))
                )}
              </div>
            ),
          },
          {
            key: 'status',
            label: 'Status',
            render: (m) => <StatusBadge status={m.isActive ? 'active' : 'inactive'} />,
          },
          {
            key: 'actions',
            label: '',
            render: (m) =>
              m.role === 'team_member' ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-ghost px-2.5 py-1 text-xs"
                    onClick={() => {
                      setPermTarget(m);
                      setPermDraft(simpleFromFlags(m.permissions));
                    }}
                  >
                    Access
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2.5 py-1 text-xs"
                    onClick={() => toggleActive(m)}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {m.isActive ? 'Off' : 'On'}
                  </button>
                </div>
              ) : null,
          },
        ]}
        data={members}
        loading={loading}
        error={error}
        emptyTitle="No team members yet"
        emptyDescription="Add someone and tick their access."
      />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add team member">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="label">Name</label>
            <input
              required
              className="input"
              value={form.name}
              onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              required
              className="input"
              value={form.email}
              onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              type="password"
              required
              minLength={8}
              className="input"
              value={form.password}
              onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Phone (optional)</label>
            <input
              className="input"
              value={form.phone}
              onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
            />
          </div>
          <div>
            <p className="label">What can they do?</p>
            <PermissionToggles value={simple} onChange={setSimple} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Add'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(permTarget)}
        onClose={() => setPermTarget(null)}
        title={`Access for ${permTarget?.name || ''}`}
      >
        <PermissionToggles value={permDraft} onChange={setPermDraft} />
        <div className="flex justify-end gap-2 mt-5">
          <button type="button" className="btn-ghost" onClick={() => setPermTarget(null)}>
            Cancel
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={savePerms}>
            {saving ? 'Saving…' : 'Save access'}
          </button>
        </div>
      </Modal>
    </div>
  );
};
