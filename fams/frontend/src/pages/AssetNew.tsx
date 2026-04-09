import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { assetsApi, entitiesApi } from '@/services/api'
import { Entity, AssetCategory } from '@/types'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Save } from 'lucide-react'
import toast from 'react-hot-toast'

type FormData = {
  name: string
  description: string
  entity_id: number
  category_id: number
  purchase_date: string
  invoice_number: string
  vendor: string
  cost: number
  installation_cost: number
  location: string
  department: string
  serial_number: string
  useful_life_years: number
  warranty_expiry: string
}

export default function AssetNew() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>()

  const { data: entities } = useQuery<Entity[]>({
    queryKey: ['entities'],
    queryFn: () => entitiesApi.list().then((r) => r.data),
  })

  const { data: categories } = useQuery<AssetCategory[]>({
    queryKey: ['categories'],
    queryFn: () => entitiesApi.categories().then((r) => r.data),
  })

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      assetsApi.create({
        ...data,
        entity_id: Number(data.entity_id),
        category_id: Number(data.category_id),
        cost: Number(data.cost),
        installation_cost: Number(data.installation_cost) || 0,
        useful_life_years: data.useful_life_years ? Number(data.useful_life_years) : undefined,
        warranty_expiry: data.warranty_expiry || undefined,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['assets'] })
      toast.success('Asset created successfully')
      navigate(`/assets/${res.data.id}`)
    },
    onError: () => toast.error('Failed to create asset'),
  })

  return (
    <div className="p-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Add New Asset</h1>
          <p className="text-sm text-gray-500">Fill in the asset details to create a new record</p>
        </div>
      </div>

      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
        {/* Basic Info */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-gray-900 pb-2 border-b">Basic Information</h2>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Asset Name *</label>
              <input {...register('name', { required: true })} className="input" placeholder="e.g. Dell Latitude 5540 Laptop" />
              {errors.name && <p className="text-xs text-red-500 mt-1">Required</p>}
            </div>

            <div>
              <label className="label">Entity *</label>
              <select {...register('entity_id', { required: true })} className="input">
                <option value="">Select entity</option>
                {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              {errors.entity_id && <p className="text-xs text-red-500 mt-1">Required</p>}
            </div>

            <div>
              <label className="label">Category *</label>
              <select {...register('category_id', { required: true })} className="input">
                <option value="">Select category</option>
                {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.category_id && <p className="text-xs text-red-500 mt-1">Required</p>}
            </div>

            <div className="col-span-2">
              <label className="label">Description</label>
              <textarea {...register('description')} className="input" rows={2} placeholder="Optional description" />
            </div>
          </div>
        </div>

        {/* Financial Details */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-gray-900 pb-2 border-b">Financial Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Purchase Date *</label>
              <input type="date" {...register('purchase_date', { required: true })} className="input" />
              {errors.purchase_date && <p className="text-xs text-red-500 mt-1">Required</p>}
            </div>

            <div>
              <label className="label">Invoice Number</label>
              <input {...register('invoice_number')} className="input" placeholder="INV-2024-001" />
            </div>

            <div>
              <label className="label">Vendor / Supplier</label>
              <input {...register('vendor')} className="input" placeholder="Vendor name" />
            </div>

            <div>
              <label className="label">Asset Cost (₹) *</label>
              <input type="number" step="0.01" {...register('cost', { required: true, min: 0 })} className="input" placeholder="0.00" />
              {errors.cost && <p className="text-xs text-red-500 mt-1">Required</p>}
            </div>

            <div>
              <label className="label">Installation Cost (₹)</label>
              <input type="number" step="0.01" {...register('installation_cost')} className="input" placeholder="0.00" defaultValue={0} />
            </div>

            <div>
              <label className="label">Useful Life (years)</label>
              <input type="number" {...register('useful_life_years')} className="input" placeholder="Auto from category" />
            </div>
          </div>
        </div>

        {/* Physical Details */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-gray-900 pb-2 border-b">Physical Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Location</label>
              <input {...register('location')} className="input" placeholder="e.g. Mumbai HQ, Floor 3" />
            </div>

            <div>
              <label className="label">Department</label>
              <input {...register('department')} className="input" placeholder="e.g. Engineering" />
            </div>

            <div>
              <label className="label">Serial Number</label>
              <input {...register('serial_number')} className="input" placeholder="Manufacturer serial" />
            </div>

            <div>
              <label className="label">Warranty Expiry</label>
              <input type="date" {...register('warranty_expiry')} className="input" />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-6">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            <Save size={16} />
            {mutation.isPending ? 'Saving…' : 'Create Asset'}
          </button>
        </div>
      </form>
    </div>
  )
}
