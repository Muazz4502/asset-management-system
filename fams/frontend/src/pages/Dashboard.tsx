import { useQuery } from '@tanstack/react-query'
import { reportsApi, entitiesApi } from '@/services/api'
import { DashboardStats, Entity } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { Link } from 'react-router-dom'
import {
  Package, TrendingDown, IndianRupee, Activity,
  AlertCircle, Clock, CheckCircle2, PlusCircle,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { useState } from 'react'
import { format } from 'date-fns'

const STATUS_COLORS: Record<string, string> = {
  active: '#22c55e',
  draft: '#f59e0b',
  disposed: '#6b7280',
  retired: '#6b7280',
  under_maintenance: '#3b82f6',
  transferred: '#8b5cf6',
  impaired: '#ef4444',
  written_off: '#ef4444',
}

const ASSET_STATUS_BADGE: Record<string, string> = {
  active: 'badge-green',
  draft: 'badge-yellow',
  disposed: 'badge-gray',
  retired: 'badge-gray',
  under_maintenance: 'badge-blue',
  transferred: 'badge-blue',
  impaired: 'badge-red',
  written_off: 'badge-red',
}

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

export default function Dashboard() {
  const { user } = useAuth()
  const [entityId, setEntityId] = useState<number | undefined>(user?.entity_id ?? undefined)

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ['entities'],
    queryFn: () => entitiesApi.list().then((r) => r.data),
  })

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard', entityId],
    queryFn: () => reportsApi.dashboard(entityId ? { entity_id: entityId } : {}).then((r) => r.data),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Welcome back, {user?.full_name} · {format(new Date(), 'd MMM yyyy')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={entityId ?? ''}
            onChange={(e) => setEntityId(e.target.value ? Number(e.target.value) : undefined)}
            className="input w-52"
          >
            <option value="">All Entities</option>
            {entities?.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          <Link to="/assets/new" className="btn-primary">
            <PlusCircle size={16} /> Add Asset
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          icon={<Package size={20} />}
          color="blue"
          label="Total Assets"
          value={stats?.total_assets ?? 0}
          sub={`${stats?.active_assets ?? 0} active · ${stats?.draft_assets ?? 0} draft`}
        />
        <KPICard
          icon={<IndianRupee size={20} />}
          color="green"
          label="Gross Block"
          value={formatINR(stats?.total_cost ?? 0)}
        />
        <KPICard
          icon={<Activity size={20} />}
          color="purple"
          label="Net Book Value"
          value={formatINR(stats?.total_net_book_value ?? 0)}
        />
        <KPICard
          icon={<TrendingDown size={20} />}
          color="orange"
          label="Accum. Depreciation"
          value={formatINR(stats?.total_accumulated_depreciation ?? 0)}
        />
      </div>

      {/* Alerts */}
      {(stats?.pending_depreciation_runs ?? 0) > 0 && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800">
          <AlertCircle size={18} />
          <span className="text-sm font-medium">
            {stats?.pending_depreciation_runs} depreciation run(s) pending approval.
          </span>
          <Link to="/depreciation" className="ml-auto text-sm font-semibold underline">
            Review now →
          </Link>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category bar chart */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-900 mb-4">NBV by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats?.assets_by_category ?? []} margin={{ left: -10 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="value" name="Net Book Value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Status pie chart */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Assets by Status</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={stats?.assets_by_status ?? []}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({ status, count }) => `${status} (${count})`}
                labelLine={false}
              >
                {(stats?.assets_by_status ?? []).map((entry) => (
                  <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#6b7280'} />
                ))}
              </Pie>
              <Legend formatter={(v) => v} />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Assets */}
      <div className="card">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Recent Assets</h3>
          <Link to="/assets" className="text-sm text-blue-600 hover:underline">View all →</Link>
        </div>
        <div className="divide-y divide-gray-50">
          {stats?.recent_assets?.length === 0 && (
            <p className="px-5 py-8 text-center text-sm text-gray-400">No assets yet. Add your first asset.</p>
          )}
          {stats?.recent_assets?.map((a) => (
            <Link
              key={a.id}
              to={`/assets/${a.id}`}
              className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                <Package size={16} className="text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{a.name}</p>
                <p className="text-xs text-gray-500">{a.asset_code} · {a.category?.name}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold text-gray-900">{formatINR(a.net_book_value)}</p>
                <span className={ASSET_STATUS_BADGE[a.status] ?? 'badge-gray'}>{a.status}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

function KPICard({
  icon, color, label, value, sub,
}: {
  icon: React.ReactNode
  color: 'blue' | 'green' | 'purple' | 'orange'
  label: string
  value: string | number
  sub?: string
}) {
  const colors = {
    blue:   'bg-blue-50 text-blue-600',
    green:  'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
  }
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}>
          {icon}
        </div>
      </div>
    </div>
  )
}
