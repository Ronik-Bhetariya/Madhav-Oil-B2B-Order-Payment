import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PlusCircle, Eye, Power } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { DataTable } from '../../components/DataTable';
import { FilterBar } from '../../components/FilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { formatINR } from '../../utils/currency';

export const OrganizationsListPage = () => {
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const fetchOrganizations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/organizations', {
        params: { page, limit: 10, search: search || undefined, status: status || undefined },
      });
      setOrgs(res.data.data);
      setPagination(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  const toggleStatus = async (org, e) => {
    e.stopPropagation();
    const nextStatus = org.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/organizations/${org._id}/status`, { status: nextStatus });
      toast.success(`Organization ${nextStatus === 'active' ? 'activated' : 'deactivated'}`);
      fetchOrganizations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Organization',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs font-mono text-slate-500">{row.organizationCode}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      label: 'Contact & Admin',
      render: (row) => (
        <div>
          <p className="text-slate-800">{row.contactPerson}</p>
          <p className="text-xs text-slate-500">{row.customerAdminId?.email || row.email}</p>
        </div>
      ),
    },
    {
      key: 'users',
      label: 'Users / Orders',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.metrics?.userCount || 0} users • {row.metrics?.orderCount || 0} orders
        </span>
      ),
    },
    {
      key: 'invoiced',
      label: 'Total Invoiced',
      render: (row) => (
        <span className="font-semibold text-slate-900">{formatINR(row.metrics?.totalInvoiced)}</span>
      ),
    },
    {
      key: 'outstanding',
      label: 'Outstanding',
      render: (row) => (
        <span className="font-semibold text-amber-700">
          {formatINR(row.metrics?.totalOutstanding)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/organizations/${row._id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-100"
          >
            <Eye className="w-3.5 h-3.5" /> View
          </Link>
          <button
            type="button"
            onClick={(e) => toggleStatus(row, e)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border ${
              row.status === 'active'
                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {row.status === 'active' ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Customers</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create a company and assign its Customer Admin.
          </p>
        </div>
        <Link to="/organizations/new" className="btn-primary">
          <PlusCircle className="w-4 h-4" /> Create Organization
        </Link>
      </div>

      <FilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by name, code, email, or contact..."
        filters={[
          {
            key: 'status',
            label: 'Status',
            value: status,
            onChange: (val) => {
              setStatus(val);
              setPage(1);
            },
            options: [
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ],
          },
        ]}
        onReset={() => {
          setSearch('');
          setStatus('');
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        data={orgs}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/organizations/${row._id}`)}
      />
    </div>
  );
};
