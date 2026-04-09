import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { employeesApi, assetsApi, entitiesApi } from '@/services/api'
import { Employee, Assignment, Asset, Entity } from '@/types'
import { Users, Plus, Search, Package, X, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

export default function Employees() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [entityId, setEntityId] = useState<string>('')
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [showNewEmpForm, setShowNewEmpForm] = useState(false)
  const [newEmp, setNewEmp] = useState({ name: '', email: '', department: '', designation: '', location: '', entity_id: '' })
  const [assignForm, setAssignForm] = useState({ asset_id: '', assigned_date: new Date().toISOString().split('T')[0] })

  const { data: entities } = useQuery<Entity[]>({ queryKey: ['entities'], queryFn: () => entitiesApi.list().then((r) => r.data) })
  const { data: employees, isLoading } = useQuery<Employee[]>({
    queryKey: ['employees', search, entityId],
    queryFn: () => employeesApi.list({ search: search || undefined, entity_id: entityId || undefined }).then((r) => r.data),
  })
  const { data: empAssets } = useQuery<Assignment[]>({
    queryKey: ['emp-assets', selectedEmp?.id],
    queryFn: () => employeesApi.assets(selectedEmp!.id).then((r) => r.data),
    enabled: !!selectedEmp,
  })
  const { data: allAssets } = useQuery<Asset[]>({
    queryKey: ['assets-active'],
    queryFn: () => assetsApi.list({ status: 'active' }).then((r) => r.data),
    enabled: showAssignModal,
  })

  const createEmpMutation = useMutation({
    mutationFn: () => employeesApi.create({ ...newEmp, entity_id: newEmp.entity_id ? Number(newEmp.entity_id) : undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast.success('Employee added')
      setShowNewEmpForm(false)
      setNewEmp({ name: '', email: '', department: '', designation: '', location: '', entity_id: '' })
    },
  })

  const assignMutation = useMutation({
    mutationFn: () =>
      employeesApi.assign({ asset_id: Number(assignForm.asset_id), employee_id: selectedEmp!.id, assigned_date: assignForm.assigned_date }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['emp-assets', selectedEmp?.id] })
      toast.success('Asset assigned')
      setShowAssignModal(false)
      setAssignForm({ asset_id: '', assigned_date: new Date().toISOString().split('T')[0] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail ?? 'Failed to assign'),
  })

  const returnMutation = useMutation({
    mutationFn: (assignmentId: number) => employeesApi.return(assignmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['emp-assets', selectedEmp?.id] })
      toast.success('Asset returned')
    },
  })

  return (
    <div className="p-6 space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
          <p className="text-sm text-gray-500 mt-0.5">{employees?.length ?? 0} active employees</p>
        </div>
        <button onClick={() => setShowNewEmpForm(!showNewEmpForm)} className="btn-primary">
          <Plus size={16} /> Add Employee
        </button>
      </div>

      {/* Add employee form */}
      {showNewEmpForm && (
        <div className="card p-5 space-y-4">
          <h2 className="font-semibold">New Employee</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="label">Name *</label>
              <input className="input" value={newEmp.name} onChange={(e) => setNewEmp({ ...newEmp, name: e.target.value })} placeholder="Full name" />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" value={newEmp.email} onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })} placeholder="email@company.in" />
            </div>
            <div>
              <label className="label">Entity</label>
              <select className="input" value={newEmp.entity_id} onChange={(e) => setNewEmp({ ...newEmp, entity_id: e.target.value })}>
                <option value="">Select entity</option>
                {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Department</label>
              <input className="input" value={newEmp.department} onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })} placeholder="Engineering" />
            </div>
            <div>
              <label className="label">Designation</label>
              <input className="input" value={newEmp.designation} onChange={(e) => setNewEmp({ ...newEmp, designation: e.target.value })} placeholder="Senior Engineer" />
            </div>
            <div>
              <label className="label">Location</label>
              <input className="input" value={newEmp.location} onChange={(e) => setNewEmp({ ...newEmp, location: e.target.value })} placeholder="Mumbai" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => createEmpMutation.mutate()} disabled={!newEmp.name || createEmpMutation.isPending} className="btn-primary text-sm">
              {createEmpMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : null}
              Save Employee
            </button>
            <button onClick={() => setShowNewEmpForm(false)} className="btn-secondary text-sm">Cancel</button>
          </div>
        </div>
      )}

      <div className="flex gap-4">
        {/* Employee list */}
        <div className="flex-1 card overflow-hidden">
          <div className="p-4 border-b flex gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input className="input pl-9" placeholder="Search employees…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="input w-44" value={entityId} onChange={(e) => setEntityId(e.target.value)}>
              <option value="">All Entities</option>
              {entities?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-10"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" /></div>
          ) : (
            <div className="divide-y divide-gray-100 max-h-[60vh] overflow-y-auto">
              {employees?.map((emp) => (
                <div
                  key={emp.id}
                  onClick={() => setSelectedEmp(selectedEmp?.id === emp.id ? null : emp)}
                  className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${selectedEmp?.id === emp.id ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                >
                  <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-700 text-sm shrink-0">
                    {emp.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-900 truncate">{emp.name}</p>
                    <p className="text-xs text-gray-500 truncate">{emp.designation} · {emp.department}</p>
                  </div>
                  <div className="text-xs text-gray-400 shrink-0">{emp.location}</div>
                </div>
              ))}
              {!employees?.length && (
                <div className="py-10 text-center text-sm text-gray-400">
                  <Users size={24} className="mx-auto mb-2 opacity-40" />
                  No employees found
                </div>
              )}
            </div>
          )}
        </div>

        {/* Employee detail panel */}
        {selectedEmp && (
          <div className="w-80 card overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm">{selectedEmp.name}</p>
                <p className="text-xs text-gray-500">{selectedEmp.email}</p>
              </div>
              <button onClick={() => setSelectedEmp(null)} className="btn-ghost p-1.5"><X size={14} /></button>
            </div>
            <div className="p-4 space-y-3 text-sm border-b">
              {[
                ['Department', selectedEmp.department],
                ['Designation', selectedEmp.designation],
                ['Location', selectedEmp.location],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-gray-500">{k}</span>
                  <span className="font-medium text-gray-900">{v || '—'}</span>
                </div>
              ))}
            </div>

            {/* Assets assigned */}
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="font-semibold text-sm">Assets Assigned</p>
                <button onClick={() => setShowAssignModal(true)} className="btn-primary py-1 text-xs">
                  <Package size={12} /> Assign
                </button>
              </div>
              {!empAssets?.length && <p className="text-xs text-gray-400 text-center py-3">No active assignments</p>}
              <div className="space-y-2">
                {empAssets?.map((a) => (
                  <div key={a.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                    <Package size={13} className="text-blue-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{a.asset?.name}</p>
                      <p className="text-xs text-gray-400">{a.asset?.asset_code}</p>
                    </div>
                    <button
                      onClick={() => returnMutation.mutate(a.id)}
                      className="text-xs text-red-500 hover:text-red-700 shrink-0"
                    >
                      Return
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Assign modal */}
      {showAssignModal && selectedEmp && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="card w-96 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Assign Asset to {selectedEmp.name}</h2>
              <button onClick={() => setShowAssignModal(false)} className="btn-ghost p-1.5"><X size={14} /></button>
            </div>
            <div>
              <label className="label">Asset *</label>
              <select className="input" value={assignForm.asset_id} onChange={(e) => setAssignForm({ ...assignForm, asset_id: e.target.value })}>
                <option value="">Select active asset</option>
                {allAssets?.map((a) => <option key={a.id} value={a.id}>{a.asset_code} — {a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Assignment Date *</label>
              <input type="date" className="input" value={assignForm.assigned_date} onChange={(e) => setAssignForm({ ...assignForm, assigned_date: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => assignMutation.mutate()}
                disabled={!assignForm.asset_id || assignMutation.isPending}
                className="btn-primary flex-1"
              >
                {assignMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
                Assign
              </button>
              <button onClick={() => setShowAssignModal(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
