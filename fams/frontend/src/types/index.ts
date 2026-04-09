export type UserRole =
  | 'finance_manager'
  | 'finance_executive'
  | 'hr_admin'
  | 'department_head'
  | 'system_admin'
  | 'auditor'

export type AssetStatus =
  | 'draft'
  | 'active'
  | 'transferred'
  | 'under_maintenance'
  | 'impaired'
  | 'disposed'
  | 'written_off'
  | 'retired'

export type DepRunStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected'

export interface User {
  id: number
  email: string
  full_name: string
  role: UserRole
  entity_id: number | null
  is_active: boolean
}

export interface Entity {
  id: number
  name: string
  cin: string | null
  pan: string | null
  gst: string | null
  address: string | null
  fy_start_month: number
  capitalization_threshold: number
  residual_value_pct: number
  is_active: boolean
}

export interface AssetCategory {
  id: number
  name: string
  schedule_ii_class: string | null
  slm_rate: number
  wdv_rate: number
  default_useful_life: number
  default_residual_pct: number
  is_active: boolean
}

export interface Asset {
  id: number
  asset_code: string
  name: string
  description: string | null
  category_id: number
  entity_id: number
  purchase_date: string
  invoice_number: string | null
  vendor: string | null
  cost: number
  installation_cost: number
  total_cost: number
  residual_value: number
  useful_life_years: number
  accumulated_depreciation: number
  net_book_value: number
  location: string | null
  department: string | null
  serial_number: string | null
  status: AssetStatus
  capitalization_date: string | null
  warranty_expiry: string | null
  created_at: string
  category: AssetCategory | null
  entity: Entity | null
}

export interface DepreciationRecord {
  id: number
  asset_id: number
  opening_nbv: number
  depreciation_amount: number
  closing_nbv: number
  method: string
  asset: Asset | null
}

export interface DepreciationRun {
  id: number
  entity_id: number
  run_type: string
  period_month: number
  period_year: number
  total_depreciation: number
  asset_count: number
  status: DepRunStatus
  approved_by_id: number | null
  approved_at: string | null
  notes: string | null
  zoho_journal_id: string | null
  created_at: string
  records: DepreciationRecord[]
  entity: Entity | null
}

export interface Employee {
  id: number
  keka_id: string | null
  name: string
  email: string | null
  department: string | null
  designation: string | null
  location: string | null
  reporting_manager: string | null
  status: string
  entity_id: number | null
}

export interface Assignment {
  id: number
  asset_id: number
  employee_id: number
  assigned_date: string
  returned_date: string | null
  status: string
  notes: string | null
  employee: Employee | null
  asset: Asset | null
}

export interface DashboardStats {
  total_assets: number
  active_assets: number
  draft_assets: number
  total_cost: number
  total_net_book_value: number
  total_accumulated_depreciation: number
  assets_by_category: { name: string; count: number; value: number }[]
  assets_by_status: { status: string; count: number }[]
  recent_assets: Asset[]
  pending_depreciation_runs: number
}
