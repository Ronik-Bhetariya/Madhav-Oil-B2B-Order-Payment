import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Save, ShieldCheck, Search } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { PERMISSION_GROUPS } from '../../utils/permissions';
import { StatusBadge } from '../../components/StatusBadge';

export const PermissionManagementPage = () => {
  const [members, setMembers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [draftPerms, setDraftPerms] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', { params: { limit: 100 } });
      const teamOnly = (res.data.data || []).filter((u) => u.role === 'team_member');
      setMembers(teamOnly);
      if (teamOnly.length > 0) {
        setSelectedId((prev) => prev || teamOnly[0]._id);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const selectedMember = members.find((m) => m._id === selectedId) || null;

  useEffect(() => {
    if (selectedMember) {
      setDraftPerms({ ...(selectedMember.permissions || {}) });
    }
  }, [selectedMember]);

  const togglePerm = (key) => {
    setDraftPerms((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    if (!selectedMember) return;
    setSaving(true);
    try {
      const res = await api.patch(`/users/${selectedMember._id}/permissions`, {
        permissions: draftPerms,
      });
      setMembers((prev) =>
        prev.map((m) => (m._id === selectedMember._id ? res.data.data : m))
      );
      toast.success(`Permissions updated for ${selectedMember.name} & audit log recorded`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const filteredMembers = members.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Permission Management</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Assign granular RBAC privileges to team members. All permission changes generate immutable
          audit records.
        </p>
      </div>

      {loading ? (
        <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : members.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">No team members found in your organization.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Member Selector */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3 h-fit">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search team member..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {filteredMembers.map((m) => {
                const isSelected = m._id === selectedId;
                const enabledCount = Object.values(m.permissions || {}).filter(Boolean).length;
                return (
                  <button
                    key={m._id}
                    type="button"
                    onClick={() => setSelectedId(m._id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      isSelected ? 'bg-navy-50 border border-navy-200' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-slate-900">{m.name}</p>
                      <StatusBadge status={m.isActive ? 'active' : 'inactive'} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{m.email}</p>
                    <p className="text-[11px] font-medium text-navy-700 mt-1">
                      {enabledCount} / 14 permissions enabled
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Permission Grid */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            {selectedMember && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-navy-50 text-navy-700">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{selectedMember.name}</h2>
                      <p className="text-xs text-slate-500">{selectedMember.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save Permissions'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {PERMISSION_GROUPS.map((group) => (
                    <div
                      key={group.group}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-navy-800 mb-3">
                        {group.group}
                      </p>
                      <div className="space-y-3">
                        {group.items.map((item) => (
                          <label
                            key={item.key}
                            className="flex items-start justify-between gap-3 cursor-pointer"
                          >
                            <div>
                              <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                              <p className="text-[11px] text-slate-500">{item.desc}</p>
                            </div>
                            <input
                              type="checkbox"
                              checked={Boolean(draftPerms[item.key])}
                              onChange={() => togglePerm(item.key)}
                              className="mt-1 h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-600"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
