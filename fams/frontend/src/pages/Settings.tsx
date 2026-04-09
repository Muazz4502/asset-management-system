import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { entitiesApi } from '@/services/api'
import { Entity, AssetCategory } from '@/types'
import { Building2, Tag, Plus, X, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function Settings() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'entities' | 'categories'>('entities')

  const { data: entities } = useQuery<Entity[]>({ queryKey: ['entities'], queryFn: () => entitiesApi.list().then((r) => r.data) })
  const { data: categories } = useQuery<AssetCategory[]>({ queryKey: ['categories'], queryFn: () => entitiesApi.categories().then((r) => r.data) })

  const [showEntityForm, setShowEntityForm] = useState(false)
  const [entityForm, setEntityForm] = useState({ name: '', cin: '', pan: '', gst: '', address: '', fy_start_month: 4, capitalization_threshold: 5000, residual_value_pct: 5 })

  const [showCatForm, setShowCatForm] = useState(false)
  const [catForm, setCatForm] = useState({ name: '', schedule_ii_class: '', slm_rate: 0, wdv_rate: 0, default_useful_life: 3, default_residual_pct: 5 })

  const createEntityMutation = useMutation({
    mutationFn: () => entitiesApi.create(entityForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['entities'] }); toast.success('Entity created'); setShowEntityForm(false) },
    onError: () => toast.error('Failed to create entity'),
  })

  const createCatMutation = useMutation({
    mutationFn: () => entitiesApi.createCategory(catForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categories'] }); toast.success('Category created'); setShowCatForm(false) },
    onError: () => toast.error('Failed to create category'),
  })

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage entities, asset categories, and system configuration</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 rounded-lg w-fit">
        {[
          { key: 'entities', label: 'Entities', icon: Building2 },
          { key: 'categories', label: 'Asset Categories', icon: Tag },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key as typeof tab)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${tab === key ? 'bg-white shadow text-blue-700' : 'text-gray-600 hover:text-gray-800'}`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* Entities */}
      {tab === 'entities' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setShowEntityForm(!showEntityForm)} className="btn-primary">
              <Plus size={16} /> Add Entity
            </button>
          </div>

          {showEntityForm && (
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">New Entity</h2>
                <button onClick={() => setShowEntityForm(false)}><X size={16} /></button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { key: 'name', label: 'Company Name *', placeholder: 'Acme Pvt. Ltd.' },
                  { key: 'cin', label: 'CIN', placeholder: 'U72200MH2020PTC123456' },
                  { key: 'pan', label: 'PAN', placeholder: 'AABCA1234A' },
                  { key: 'gst', label: 'GST Number', placeholder: '27AABCA1234A1ZS' },
                ].map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <label className="label">{label}</label>
                    <input className="input" placeholder={placeholder} value={(entityForm as any)[key]} onChange={(e) => setEntityForm({ ...entityForm, [key]: e.target.value })} />
                  </div>
                ))}
                <div className="col-span-2">
                  <label className="label">Address</label>
                  <textarea className="input" rows={2} value={entityForm.address} onChange={(e) => setEntityForm({ ...entityForm, address: e.target.value })} />
                </div>
                <div>
                  <label className="label">FY Start Month</label>
                  <select className="input" value={entityForm.fy_start_month} onChange={(e) => setEntityForm({ ...entityForm, fy_start_month: Number(e.target.value) })}>
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Capitalization Threshold (₹)</label>
                  <input type="number" className="input" value={entityForm.capitalization_threshold} onChange={(e) => setEntityForm({ ...entityForm, capitalization_threshold: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="label">Residual Value %</label>
                  <input type="number" step="0.5" className="input" value={entityForm.residual_value_pct} onChange={(e) => setEntityForm({ ...entityForm, residual_value_pct: Number(e.target.value) })} />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => createEntityMutation.mutate()} disabled={!entityForm.name || createEntityMutation.isPending} className="btn-primary">
                  {createEntityMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : null} Save Entity
                </button>
                <button onClick={() => setShowEntityForm(false)} className="btn-secondary">Cancel</button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {entities?.map((e) => (
              <div key={e.id} className="card p-5">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <Building2 size={18} className="text-blue-600" />
                  </div>
                  <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-gray-500">Company Name</p>
                      <p className="font-semibold text-gray-900">{e.name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">CIN</p>
                      <p className="font-mono text-xs">{e.cin || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">PAN</p>
                      <p className="font-mono text-xs">{e.pan || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">FY Start · Cap. Threshold</p>
                      <p className="text-xs">{MONTHS[e.fy_start_month - 1]} · ₹{e.capitalization_threshold.toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Categories */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setShowCatForm(!showCatForm)} className="btn-primary">
              <Plus size={16} /> Add Category
            </button>
          </div>

          {showCatForm && (
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">New Asset Category</h2>
                <button onClick={() => setShowCatForm(false)}><X size={16} /></button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Category Name *</label>
                  <input className="input" placeholder="e.g. Computers & Laptops" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="label">Schedule II Class</label>
                  <input className="input" placeholder="Schedule II Part A" value={catForm.schedule_ii_class} onChange={(e) => setCatForm({ ...catForm, schedule_ii_class: e.target.value })} />
                </div>
                <div>
                  <label className="label">SLM Rate (% p.a.)</label>
                  <input type="number" step="0.01" className="input" value={catForm.slm_rate} onChange={(e) => setCatForm({ ...catForm, slm_rate: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="label">WDV Rate (% p.a.)</label>
                  <input type="number" step="0.01" className="input" value={catForm.wdv_rate} onChange={(e) => setCatForm({ ...catForm, wdv_rate: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="label">Default Useful Life (years)</label>
                  <input type="number" className="input" value={catForm.default_useful_life} onChange={(e) => setCatForm({ ...catForm, default_useful_life: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="label">Residual Value %</label>
                  <input type="number" step="0.5" className="input" value={catForm.default_residual_pct} onChange={(e) => setCatForm({ ...catForm, default_residual_pct: Number(e.target.value) })} />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => createCatMutation.mutate()} disabled={!catForm.name || createCatMutation.isPending} className="btn-primary">
                  {createCatMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : null} Save Category
                </button>
                <button onClick={() => setShowCatForm(false)} className="btn-secondary">Cancel</button>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b">
                  {['Category', 'Schedule II Class', 'SLM Rate', 'WDV Rate', 'Useful Life', 'Residual %'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {categories?.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{c.schedule_ii_class || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.slm_rate}%</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.wdv_rate}%</td>
                    <td className="px-4 py-3">{c.default_useful_life} yrs</td>
                    <td className="px-4 py-3">{c.default_residual_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
