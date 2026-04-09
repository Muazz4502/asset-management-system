import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { assetsApi, entitiesApi } from '@/services/api'
import { Asset, AssetCategory, Entity } from '@/types'
import { PlusCircle, Search, Filter, Package, ChevronRight } from 'lucide-react'
import { format } from 'date-fns'

const STATUS_BADGE: Record<string, string> = {
  active: 'badge-green',
  draft: 'badge-yellow',
  disposed: 'badge-gray',
  retired: 'badge-gray',
  under_maintenance: 'badge-blue',
  transferred: 'badge-blue',
  impaired: 'badge-red',
  written_off: 'badge-red',
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

export default function Assets() {
  const [search, setSearch] = useState('')
  const [entityId, setEntityId] = useState<string>('')
  const [status, setStatus] = useState<string>('')
  const [categoryId, setCategoryId] = useState<string>('')

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ['entities'],
    queryFn: () => entitiesApi.list().then((r) => r.data),
  })

  const { data: categories } = useQuery<AssetCategory[]>({
    queryKey: ['categories'],
    queryFn: () => entitiesApi.categories().then((r) => r.data),
  })

  const { data: assets, isLoading } = useQuery<Asset[]>({
    queryKey: ['assets', search, entityId, status, categoryId],
    queryFn: () =>
      assetsApi
        .list({
          search: search || undefined,
          entity_id: entityId || undefined,
          status: status || undefined,
          category_id: categoryId || undefined,
        })
        .then((r) => r.data),
  })

  return (
    <div className="p-6 space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Assets</h1>
          <p className="text-sm text-gray-500 mt-0.5">{assets?.length ?? 0} assets</p>
        </div>
        <Link to="/assets/new" className="btn-primary">
          <PlusCircle size={16} /> Add Asset
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input pl-9"
            placeholder="Search assets…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-44" value={entityId} onChange={(e) => setEntityId(e.target.value)}>
          <option value="">All Entities</option>
          {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select className="input w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Status</option>
          {['draft', 'active', 'transferred', 'under_maintenance', 'impaired', 'disposed', 'written_off', 'retired'].map(
            (s) => <option key={s} value={s} className="capitalize">{s.replace(/_/g, ' ')}</option>
          )}
        </select>
        <select className="input w-48" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All Categories</option>
          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Asset Code', 'Name', 'Category', 'Entity', 'Cost', 'NBV', 'Status', 'Purchase Date', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading && (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
                  </td>
                </tr>
              )}
              {!isLoading && assets?.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    <Package size={32} className="mx-auto mb-2 opacity-40" />
                    No assets found
                  </td>
                </tr>
              )}
              {assets?.map((a) => (
                <tr key={a.id} className="table-row-hover">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-blue-700">{a.asset_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900 max-w-48 truncate">{a.name}</div>
                    {a.vendor && <div className="text-xs text-gray-400">{a.vendor}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{a.category?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-32 truncate">{a.entity?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-right font-medium whitespace-nowrap">{fmt(a.total_cost)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900 whitespace-nowrap">{fmt(a.net_book_value)}</td>
                  <td className="px-4 py-3">
                    <span className={STATUS_BADGE[a.status] ?? 'badge-gray'}>{a.status}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {a.purchase_date ? format(new Date(a.purchase_date), 'dd MMM yyyy') : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Link to={`/assets/${a.id}`} className="btn-ghost p-1.5">
                      <ChevronRight size={16} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
