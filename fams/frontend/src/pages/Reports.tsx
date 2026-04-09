import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportsApi, entitiesApi } from '@/services/api'
import { Entity } from '@/types'
import { FileText, Download, BarChart2, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

const CURRENT_FY = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1

export default function Reports() {
  const [entityId, setEntityId] = useState<string>('')
  const [fyYear, setFyYear] = useState(CURRENT_FY)
  const [downloadingFAR, setDownloadingFAR] = useState(false)
  const [scheduleType, setScheduleType] = useState<'book' | 'tax'>('book')

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ['entities'],
    queryFn: () => entitiesApi.list().then((r) => r.data),
  })

  const { data: schedule, isLoading: loadingSchedule } = useQuery({
    queryKey: ['dep-schedule', entityId, fyYear, scheduleType],
    queryFn: () =>
      reportsApi
        .depreciationSchedule({ entity_id: entityId, fy_year: fyYear, run_type: scheduleType })
        .then((r) => r.data),
    enabled: !!entityId,
  })

  const downloadFAR = async () => {
    if (!entityId) { toast.error('Select an entity first'); return }
    setDownloadingFAR(true)
    try {
      const res = await reportsApi.farDownload(Number(entityId), fyYear)
      const url = URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `FAR_FY${fyYear}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('FAR downloaded')
    } catch {
      toast.error('Download failed')
    } finally {
      setDownloadingFAR(false)
    }
  }

  const FY_YEARS = [2022, 2023, 2024, 2025, 2026]

  return (
    <div className="p-6 space-y-5 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="text-sm text-gray-500 mt-0.5">Statutory and management reports</p>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-end">
        <div>
          <label className="label">Entity</label>
          <select className="input w-52" value={entityId} onChange={(e) => setEntityId(e.target.value)}>
            <option value="">Select entity</option>
            {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Financial Year</label>
          <select className="input w-36" value={fyYear} onChange={(e) => setFyYear(Number(e.target.value))}>
            {FY_YEARS.map((y) => <option key={y} value={y}>FY {y}-{String(y + 1).slice(2)}</option>)}
          </select>
        </div>
      </div>

      {/* Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* FAR Download */}
        <div className="card p-5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center shrink-0">
              <FileText size={18} className="text-green-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900">Fixed Asset Register (FAR)</h3>
              <p className="text-xs text-gray-500 mt-1">
                Companies Act compliant FAR with all 15 mandatory columns. Excel format.
              </p>
              <button
                onClick={downloadFAR}
                disabled={downloadingFAR || !entityId}
                className="btn-primary mt-3 text-xs"
              >
                {downloadingFAR ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                Download FAR
              </button>
            </div>
          </div>
        </div>

        {/* Depreciation Schedule */}
        <div className="card p-5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
              <BarChart2 size={18} className="text-blue-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900">Depreciation Schedule</h3>
              <p className="text-xs text-gray-500 mt-1">
                Asset-wise monthly depreciation breakdown for the financial year.
              </p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => setScheduleType('book')}
                  className={scheduleType === 'book' ? 'btn-primary text-xs py-1.5' : 'btn-secondary text-xs py-1.5'}
                >
                  Book (SLM)
                </button>
                <button
                  onClick={() => setScheduleType('tax')}
                  className={scheduleType === 'tax' ? 'btn-primary text-xs py-1.5' : 'btn-secondary text-xs py-1.5'}
                >
                  Tax (WDV)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Depreciation Schedule Table */}
      {entityId && (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">
              {scheduleType === 'book' ? 'Book (SLM)' : 'Tax (WDV)'} Depreciation Schedule — FY {fyYear}-{String(fyYear + 1).slice(2)}
            </h3>
          </div>
          {loadingSchedule ? (
            <div className="flex items-center justify-center py-10">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
            </div>
          ) : !schedule?.schedule?.length ? (
            <p className="py-10 text-center text-sm text-gray-400">
              No approved depreciation runs found for this period
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Asset Code</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Asset Name</th>
                    {[4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].map((m) => (
                      <th key={m} className="px-2 py-3 text-center text-xs font-semibold text-gray-500 uppercase">
                        {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {schedule.schedule.map((item: any) => (
                    <tr key={item.asset_code} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-mono text-xs text-blue-700">{item.asset_code}</td>
                      <td className="px-4 py-2.5 text-gray-900 max-w-48 truncate">{item.asset_name}</td>
                      {[4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].map((m) => (
                        <td key={m} className="px-2 py-2.5 text-center text-xs text-gray-600">
                          {item.monthly[m] ? `₹${Math.round(item.monthly[m]).toLocaleString('en-IN')}` : '—'}
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right font-semibold text-gray-900">
                        ₹{Math.round(item.total_depreciation).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Info cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Asset Addition Report', desc: 'All capitalizations for the period', soon: true },
          { title: 'Asset Disposal Report', desc: 'Disposals with gain/loss computation', soon: true },
          { title: 'Employee Asset Report', desc: 'Assets assigned by employee', soon: true },
          { title: 'Department Asset Summary', desc: 'Value & count by department', soon: true },
          { title: 'Deferred Tax Working', desc: 'Timing differences (book vs tax)', soon: true },
          { title: 'Physical Verification', desc: 'Asset verification status report', soon: true },
        ].map((r) => (
          <div key={r.title} className="card p-4 opacity-60">
            <h4 className="font-medium text-sm text-gray-900">{r.title}</h4>
            <p className="text-xs text-gray-500 mt-1">{r.desc}</p>
            <span className="badge-gray mt-2 text-xs">Coming in Phase 3</span>
          </div>
        ))}
      </div>
    </div>
  )
}
