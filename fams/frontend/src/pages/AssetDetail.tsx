import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { assetsApi } from '@/services/api'
import { Asset, DepreciationRecord, Assignment } from '@/types'
import { ArrowLeft, QrCode, CheckCircle, Package, User, Wrench, BarChart2, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

const STATUS_BADGE: Record<string, string> = {
  active: 'badge-green', draft: 'badge-yellow', disposed: 'badge-gray',
  retired: 'badge-gray', under_maintenance: 'badge-blue', transferred: 'badge-blue',
  impaired: 'badge-red', written_off: 'badge-red',
}

export default function AssetDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'overview' | 'depreciation' | 'assignments' | 'maintenance'>('overview')
  const [showQR, setShowQR] = useState(false)
  const [capitalizeDate, setCapitalizeDate] = useState(new Date().toISOString().split('T')[0])

  const { data: asset, isLoading } = useQuery<Asset>({
    queryKey: ['asset', id],
    queryFn: () => assetsApi.get(Number(id)).then((r) => r.data),
  })

  const { data: depRecords } = useQuery<DepreciationRecord[]>({
    queryKey: ['asset-dep', id],
    queryFn: () => assetsApi.depreciationRecords(Number(id)).then((r) => r.data),
    enabled: tab === 'depreciation',
  })

  const { data: assignments } = useQuery<Assignment[]>({
    queryKey: ['asset-assignments', id],
    queryFn: () => assetsApi.assignments(Number(id)).then((r) => r.data),
    enabled: tab === 'assignments',
  })

  const { data: qrData } = useQuery({
    queryKey: ['asset-qr', id],
    queryFn: () => assetsApi.qr(Number(id)).then((r) => r.data),
    enabled: showQR,
  })

  const capitalizeMutation = useMutation({
    mutationFn: () => assetsApi.capitalize(Number(id), capitalizeDate),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['asset', id] })
      qc.invalidateQueries({ queryKey: ['assets'] })
      toast.success('Asset capitalized successfully')
    },
    onError: () => toast.error('Failed to capitalize asset'),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-blue-600" size={32} />
      </div>
    )
  }

  if (!asset) return <div className="p-6 text-gray-500">Asset not found</div>

  const depPct = asset.total_cost > 0 ? (asset.accumulated_depreciation / asset.total_cost) * 100 : 0

  return (
    <div className="p-6 max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2 mt-0.5">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-gray-900">{asset.name}</h1>
            <span className={STATUS_BADGE[asset.status] ?? 'badge-gray'}>{asset.status}</span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5 font-mono">{asset.asset_code}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowQR(!showQR)} className="btn-secondary">
            <QrCode size={16} /> QR Code
          </button>
          {asset.status === 'draft' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={capitalizeDate}
                onChange={(e) => setCapitalizeDate(e.target.value)}
                className="input w-40"
              />
              <button
                onClick={() => capitalizeMutation.mutate()}
                disabled={capitalizeMutation.isPending}
                className="btn-primary"
              >
                <CheckCircle size={16} />
                Capitalize
              </button>
            </div>
          )}
        </div>
      </div>

      {/* QR modal */}
      {showQR && qrData && (
        <div className="card p-5 flex items-center gap-6">
          <img src={`data:image/png;base64,${qrData.qr_base64}`} alt="QR" className="w-32 h-32" />
          <div>
            <p className="font-semibold">{asset.asset_code}</p>
            <p className="text-sm text-gray-500">Scan to view asset details</p>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard label="Gross Block" value={fmt(asset.total_cost)} />
        <SummaryCard label="Residual Value" value={fmt(asset.residual_value)} />
        <SummaryCard label="Accum. Depreciation" value={fmt(asset.accumulated_depreciation)} />
        <SummaryCard label="Net Book Value" value={fmt(asset.net_book_value)} accent />
      </div>

      {/* Depreciation progress */}
      <div className="card p-5">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-gray-600">Depreciation progress</span>
          <span className="font-semibold">{depPct.toFixed(1)}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2.5">
          <div
            className="bg-blue-600 h-2.5 rounded-full transition-all"
            style={{ width: `${Math.min(depPct, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-400 mt-1">
          <span>Purchased {asset.purchase_date ? format(new Date(asset.purchase_date), 'dd MMM yyyy') : '—'}</span>
          <span>Useful life: {asset.useful_life_years} yrs</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="card overflow-hidden">
        <div className="flex border-b border-gray-200">
          {[
            { key: 'overview', label: 'Overview', icon: Package },
            { key: 'depreciation', label: 'Depreciation', icon: BarChart2 },
            { key: 'assignments', label: 'Assignments', icon: User },
            { key: 'maintenance', label: 'Maintenance', icon: Wrench },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key as typeof tab)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-2 transition-colors ${
                tab === key
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === 'overview' && <OverviewTab asset={asset} />}
          {tab === 'depreciation' && <DepreciationTab records={depRecords} />}
          {tab === 'assignments' && <AssignmentsTab assignments={assignments} />}
          {tab === 'maintenance' && <MaintenanceTab assetId={asset.id} />}
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`card p-4 ${accent ? 'bg-blue-50 border-blue-200' : ''}`}>
      <p className="text-xs text-gray-500 font-medium">{label}</p>
      <p className={`text-xl font-bold mt-1 ${accent ? 'text-blue-700' : 'text-gray-900'}`}>{value}</p>
    </div>
  )
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-gray-500 font-medium mb-0.5">{label}</p>
      <p className="text-sm text-gray-900">{value || '—'}</p>
    </div>
  )
}

function OverviewTab({ asset }: { asset: Asset }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-5">
      <Field label="Category" value={asset.category?.name} />
      <Field label="Entity" value={asset.entity?.name} />
      <Field label="Status" value={asset.status} />
      <Field label="Vendor" value={asset.vendor} />
      <Field label="Invoice Number" value={asset.invoice_number} />
      <Field label="Serial Number" value={asset.serial_number} />
      <Field label="Location" value={asset.location} />
      <Field label="Department" value={asset.department} />
      <Field label="Capitalized On" value={asset.capitalization_date ? format(new Date(asset.capitalization_date), 'dd MMM yyyy') : null} />
      <Field label="Warranty Expiry" value={asset.warranty_expiry ? format(new Date(asset.warranty_expiry), 'dd MMM yyyy') : null} />
      <Field label="SLM Rate" value={asset.category ? `${asset.category.slm_rate}% p.a.` : null} />
      <Field label="WDV Rate" value={asset.category ? `${asset.category.wdv_rate}% p.a.` : null} />
    </div>
  )
}

function DepreciationTab({ records }: { records?: DepreciationRecord[] }) {
  if (!records?.length) return <p className="text-sm text-gray-400 text-center py-8">No depreciation records yet</p>
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b">
          {['Method', 'Opening NBV', 'Depreciation', 'Closing NBV'].map((h) => (
            <th key={h} className="pb-2 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {records.map((r) => (
          <tr key={r.id}>
            <td className="py-2 uppercase text-xs font-mono">{r.method}</td>
            <td className="py-2">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(r.opening_nbv)}</td>
            <td className="py-2 text-red-600">-{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(r.depreciation_amount)}</td>
            <td className="py-2 font-semibold">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(r.closing_nbv)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function AssignmentsTab({ assignments }: { assignments?: Assignment[] }) {
  if (!assignments?.length) return <p className="text-sm text-gray-400 text-center py-8">No assignments yet</p>
  return (
    <div className="space-y-3">
      {assignments.map((a) => (
        <div key={a.id} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
          <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm shrink-0">
            {a.employee?.name?.charAt(0)}
          </div>
          <div className="flex-1">
            <p className="font-medium text-sm">{a.employee?.name}</p>
            <p className="text-xs text-gray-500">{a.employee?.department} · {a.employee?.designation}</p>
          </div>
          <div className="text-right text-xs text-gray-500">
            <p>Assigned {a.assigned_date ? format(new Date(a.assigned_date), 'dd MMM yyyy') : '—'}</p>
            {a.returned_date && <p>Returned {format(new Date(a.returned_date), 'dd MMM yyyy')}</p>}
            <span className={a.status === 'active' ? 'badge-green' : 'badge-gray'}>{a.status}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

function MaintenanceTab({ assetId }: { assetId: number }) {
  const qc = useQueryClient()
  const { data: logs } = useQuery({
    queryKey: ['asset-maintenance', assetId],
    queryFn: () => assetsApi.maintenance(assetId).then((r) => r.data),
  })
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ maintenance_date: '', maintenance_type: 'preventive', cost: '', vendor: '', notes: '' })

  const mutation = useMutation({
    mutationFn: () => assetsApi.addMaintenance(assetId, { ...form, cost: Number(form.cost) || 0 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['asset-maintenance', assetId] })
      setShowForm(false)
      setForm({ maintenance_date: '', maintenance_type: 'preventive', cost: '', vendor: '', notes: '' })
      toast.success('Maintenance log added')
    },
  })

  return (
    <div className="space-y-4">
      <button onClick={() => setShowForm(!showForm)} className="btn-secondary text-sm">
        <Wrench size={14} /> Add Maintenance Log
      </button>

      {showForm && (
        <div className="bg-gray-50 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date *</label>
              <input type="date" value={form.maintenance_date} onChange={(e) => setForm({ ...form, maintenance_date: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Type</label>
              <select value={form.maintenance_type} onChange={(e) => setForm({ ...form, maintenance_type: e.target.value })} className="input">
                <option value="preventive">Preventive</option>
                <option value="corrective">Corrective</option>
              </select>
            </div>
            <div>
              <label className="label">Cost (₹)</label>
              <input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="input" placeholder="0" />
            </div>
            <div>
              <label className="label">Vendor</label>
              <input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} className="input" placeholder="Vendor name" />
            </div>
            <div className="col-span-2">
              <label className="label">Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="btn-primary text-sm">Save</button>
            <button onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancel</button>
          </div>
        </div>
      )}

      {!logs?.length && !showForm && <p className="text-sm text-gray-400 text-center py-6">No maintenance logs</p>}
      <div className="space-y-2">
        {logs?.map((l: any) => (
          <div key={l.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
            <Wrench size={16} className="text-gray-400 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium capitalize">{l.maintenance_type}</span>
                {l.cost > 0 && <span className="text-xs text-gray-500">₹{l.cost.toLocaleString('en-IN')}</span>}
              </div>
              {l.vendor && <p className="text-xs text-gray-500">{l.vendor}</p>}
              {l.notes && <p className="text-xs text-gray-600 mt-0.5">{l.notes}</p>}
            </div>
            <span className="text-xs text-gray-400 whitespace-nowrap">
              {l.maintenance_date ? format(new Date(l.maintenance_date), 'dd MMM yyyy') : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
