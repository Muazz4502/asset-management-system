import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { depreciationApi, entitiesApi } from '@/services/api'
import { DepreciationRun, Entity } from '@/types'
import { Calculator, CheckCircle, XCircle, Clock, Plus, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

const STATUS_BADGE: Record<string, string> = {
  draft: 'badge-gray',
  pending_approval: 'badge-yellow',
  approved: 'badge-green',
  rejected: 'badge-red',
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function Depreciation() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [entityId, setEntityId] = useState<string>(user?.entity_id?.toString() ?? '')
  const [showNew, setShowNew] = useState(false)
  const [expandedRun, setExpandedRun] = useState<number | null>(null)

  const now = new Date()
  const [runForm, setRunForm] = useState({
    entity_id: user?.entity_id ?? '',
    run_type: 'book',
    period_month: now.getMonth() + 1,
    period_year: now.getFullYear(),
    notes: '',
  })

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ['entities'],
    queryFn: () => entitiesApi.list().then((r) => r.data),
  })

  const { data: runs, isLoading } = useQuery<DepreciationRun[]>({
    queryKey: ['depreciation-runs', entityId],
    queryFn: () =>
      depreciationApi.listRuns(entityId ? { entity_id: entityId } : {}).then((r) => r.data),
  })

  const { data: expandedRunData } = useQuery<DepreciationRun>({
    queryKey: ['depreciation-run', expandedRun],
    queryFn: () => depreciationApi.getRun(expandedRun!).then((r) => r.data),
    enabled: expandedRun !== null,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      depreciationApi.createRun({
        ...runForm,
        entity_id: Number(runForm.entity_id),
        period_month: Number(runForm.period_month),
        period_year: Number(runForm.period_year),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['depreciation-runs'] })
      toast.success('Depreciation run created')
      setShowNew(false)
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail ?? 'Failed to create run'),
  })

  const approveMutation = useMutation({
    mutationFn: (runId: number) => depreciationApi.approveRun(runId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['depreciation-runs'] })
      qc.invalidateQueries({ queryKey: ['depreciation-run'] })
      qc.invalidateQueries({ queryKey: ['assets'] })
      toast.success('Depreciation run approved and applied')
    },
    onError: () => toast.error('Failed to approve'),
  })

  const rejectMutation = useMutation({
    mutationFn: (runId: number) => depreciationApi.rejectRun(runId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['depreciation-runs'] })
      toast.success('Run rejected')
    },
  })

  const isManager = ['finance_manager', 'system_admin'].includes(user?.role ?? '')

  return (
    <div className="p-6 space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Depreciation</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage depreciation runs and approvals</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="input w-52"
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
          >
            <option value="">All Entities</option>
            {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {isManager && (
            <button onClick={() => setShowNew(!showNew)} className="btn-primary">
              <Plus size={16} /> New Run
            </button>
          )}
        </div>
      </div>

      {/* New run form */}
      {showNew && (
        <div className="card p-5 space-y-4">
          <h2 className="font-semibold text-gray-900">New Depreciation Run</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="label">Entity *</label>
              <select
                className="input"
                value={runForm.entity_id}
                onChange={(e) => setRunForm({ ...runForm, entity_id: e.target.value })}
              >
                <option value="">Select entity</option>
                {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Type</label>
              <select
                className="input"
                value={runForm.run_type}
                onChange={(e) => setRunForm({ ...runForm, run_type: e.target.value })}
              >
                <option value="book">Book (SLM)</option>
                <option value="tax">Tax (WDV)</option>
              </select>
            </div>
            <div>
              <label className="label">Month</label>
              <select
                className="input"
                value={runForm.period_month}
                onChange={(e) => setRunForm({ ...runForm, period_month: Number(e.target.value) })}
              >
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Year</label>
              <select
                className="input"
                value={runForm.period_year}
                onChange={(e) => setRunForm({ ...runForm, period_year: Number(e.target.value) })}
              >
                {[2023, 2024, 2025, 2026].map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <input
              className="input"
              value={runForm.notes}
              onChange={(e) => setRunForm({ ...runForm, notes: e.target.value })}
              placeholder="Optional notes"
            />
          </div>
          <div className="flex gap-2">
            <button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !runForm.entity_id} className="btn-primary">
              {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Calculator size={16} />}
              Calculate & Create
            </button>
            <button onClick={() => setShowNew(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Runs list */}
      <div className="space-y-3">
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        )}
        {!isLoading && !runs?.length && (
          <div className="card p-12 text-center text-gray-400">
            <Calculator size={32} className="mx-auto mb-2 opacity-40" />
            <p>No depreciation runs yet</p>
          </div>
        )}

        {runs?.map((run) => (
          <div key={run.id} className="card overflow-hidden">
            <div
              className="flex items-center gap-4 p-5 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => setExpandedRun(expandedRun === run.id ? null : run.id)}
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                <Calculator size={18} className="text-blue-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-gray-900">
                    {MONTHS[(run.period_month - 1)]} {run.period_year} — {run.run_type === 'book' ? 'Book (SLM)' : 'Tax (WDV)'}
                  </p>
                  <span className={STATUS_BADGE[run.status] ?? 'badge-gray'}>{run.status.replace(/_/g, ' ')}</span>
                </div>
                <p className="text-xs text-gray-500">
                  {run.asset_count} assets · {fmt(run.total_depreciation)} total depreciation
                  {run.entity && ` · ${run.entity.name}`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isManager && run.status === 'pending_approval' && (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); approveMutation.mutate(run.id) }}
                      disabled={approveMutation.isPending}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <CheckCircle size={14} /> Approve
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); rejectMutation.mutate(run.id) }}
                      className="btn-danger py-1.5 text-xs"
                    >
                      <XCircle size={14} /> Reject
                    </button>
                  </>
                )}
                {expandedRun === run.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </div>

            {/* Expanded records */}
            {expandedRun === run.id && expandedRunData?.id === run.id && (
              <div className="border-t border-gray-100 px-5 py-4">
                {expandedRunData.approved_at && (
                  <p className="text-xs text-green-700 mb-3">
                    Approved on {format(new Date(expandedRunData.approved_at), 'dd MMM yyyy, HH:mm')}
                  </p>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        {['Asset', 'Method', 'Opening NBV', 'Depreciation', 'Closing NBV'].map((h) => (
                          <th key={h} className="pb-2 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {expandedRunData.records.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 text-sm">
                            <span className="font-mono text-xs text-blue-700">{r.asset?.asset_code}</span>
                            <span className="ml-2 text-gray-700">{r.asset?.name}</span>
                          </td>
                          <td className="py-2 uppercase text-xs font-mono">{r.method}</td>
                          <td className="py-2">{fmt(r.opening_nbv)}</td>
                          <td className="py-2 text-red-600 font-medium">-{fmt(r.depreciation_amount)}</td>
                          <td className="py-2 font-semibold">{fmt(r.closing_nbv)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-gray-300">
                        <td colSpan={3} className="py-2 font-bold text-right">Total</td>
                        <td className="py-2 font-bold text-red-600">-{fmt(expandedRunData.total_depreciation)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
