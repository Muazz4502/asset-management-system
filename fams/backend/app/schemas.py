from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import date, datetime
from app.models import UserRole, AssetStatus, DepreciationRunStatus


# ── Auth ──────────────────────────────────────────────────────────────────────

class Token(BaseModel):
    access_token: str
    token_type: str
    user: "UserOut"


class UserCreate(BaseModel):
    email: str
    full_name: str
    password: str
    role: UserRole = UserRole.finance_executive
    entity_id: Optional[int] = None


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: UserRole
    entity_id: Optional[int]
    is_active: bool

    model_config = {"from_attributes": True}


# ── Entity ────────────────────────────────────────────────────────────────────

class EntityCreate(BaseModel):
    name: str
    cin: Optional[str] = None
    pan: Optional[str] = None
    gst: Optional[str] = None
    address: Optional[str] = None
    fy_start_month: int = 4
    capitalization_threshold: float = 5000.0
    residual_value_pct: float = 5.0


class EntityOut(BaseModel):
    id: int
    name: str
    cin: Optional[str]
    pan: Optional[str]
    gst: Optional[str]
    address: Optional[str]
    fy_start_month: int
    capitalization_threshold: float
    residual_value_pct: float
    is_active: bool

    model_config = {"from_attributes": True}


# ── Asset Category ─────────────────────────────────────────────────────────────

class CategoryCreate(BaseModel):
    name: str
    schedule_ii_class: Optional[str] = None
    slm_rate: float
    wdv_rate: float
    default_useful_life: int
    default_residual_pct: float = 5.0


class CategoryOut(BaseModel):
    id: int
    name: str
    schedule_ii_class: Optional[str]
    slm_rate: float
    wdv_rate: float
    default_useful_life: int
    default_residual_pct: float
    is_active: bool

    model_config = {"from_attributes": True}


# ── Asset ─────────────────────────────────────────────────────────────────────

class AssetCreate(BaseModel):
    name: str
    description: Optional[str] = None
    category_id: int
    entity_id: int
    purchase_date: date
    invoice_number: Optional[str] = None
    vendor: Optional[str] = None
    cost: float
    installation_cost: float = 0.0
    location: Optional[str] = None
    department: Optional[str] = None
    serial_number: Optional[str] = None
    useful_life_years: Optional[int] = None
    warranty_expiry: Optional[date] = None


class AssetUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    location: Optional[str] = None
    department: Optional[str] = None
    serial_number: Optional[str] = None
    vendor: Optional[str] = None
    warranty_expiry: Optional[date] = None
    status: Optional[AssetStatus] = None


class AssetOut(BaseModel):
    id: int
    asset_code: str
    name: str
    description: Optional[str]
    category_id: int
    entity_id: int
    purchase_date: date
    invoice_number: Optional[str]
    vendor: Optional[str]
    cost: float
    installation_cost: float
    total_cost: float
    residual_value: float
    useful_life_years: int
    accumulated_depreciation: float
    net_book_value: float
    location: Optional[str]
    department: Optional[str]
    serial_number: Optional[str]
    status: AssetStatus
    capitalization_date: Optional[date]
    warranty_expiry: Optional[date]
    created_at: datetime
    category: Optional[CategoryOut] = None
    entity: Optional[EntityOut] = None

    model_config = {"from_attributes": True}


class AssetCapitalize(BaseModel):
    capitalization_date: date


# ── Depreciation ──────────────────────────────────────────────────────────────

class DepreciationRunCreate(BaseModel):
    entity_id: int
    run_type: str  # "book" or "tax"
    period_month: int
    period_year: int
    notes: Optional[str] = None


class DepreciationRecordOut(BaseModel):
    id: int
    asset_id: int
    opening_nbv: float
    depreciation_amount: float
    closing_nbv: float
    method: str
    asset: Optional[AssetOut] = None

    model_config = {"from_attributes": True}


class DepreciationRunOut(BaseModel):
    id: int
    entity_id: int
    run_type: str
    period_month: int
    period_year: int
    total_depreciation: float
    asset_count: int
    status: DepreciationRunStatus
    approved_by_id: Optional[int]
    approved_at: Optional[datetime]
    notes: Optional[str]
    zoho_journal_id: Optional[str]
    created_at: datetime
    records: List[DepreciationRecordOut] = []
    entity: Optional[EntityOut] = None

    model_config = {"from_attributes": True}


# ── Employee ──────────────────────────────────────────────────────────────────

class EmployeeCreate(BaseModel):
    keka_id: Optional[str] = None
    name: str
    email: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    location: Optional[str] = None
    reporting_manager: Optional[str] = None
    entity_id: Optional[int] = None


class EmployeeOut(BaseModel):
    id: int
    keka_id: Optional[str]
    name: str
    email: Optional[str]
    department: Optional[str]
    designation: Optional[str]
    location: Optional[str]
    reporting_manager: Optional[str]
    status: str
    entity_id: Optional[int]

    model_config = {"from_attributes": True}


class AssignmentCreate(BaseModel):
    asset_id: int
    employee_id: int
    assigned_date: date
    notes: Optional[str] = None


class AssignmentOut(BaseModel):
    id: int
    asset_id: int
    employee_id: int
    assigned_date: date
    returned_date: Optional[date]
    status: str
    notes: Optional[str]
    employee: Optional[EmployeeOut] = None
    asset: Optional[AssetOut] = None

    model_config = {"from_attributes": True}


# ── Maintenance ───────────────────────────────────────────────────────────────

class MaintenanceCreate(BaseModel):
    asset_id: int
    maintenance_date: date
    maintenance_type: str  # preventive, corrective
    cost: float = 0.0
    vendor: Optional[str] = None
    notes: Optional[str] = None


class MaintenanceOut(BaseModel):
    id: int
    asset_id: int
    maintenance_date: date
    maintenance_type: str
    cost: float
    vendor: Optional[str]
    notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardStats(BaseModel):
    total_assets: int
    active_assets: int
    draft_assets: int
    total_cost: float
    total_net_book_value: float
    total_accumulated_depreciation: float
    assets_by_category: List[dict]
    assets_by_status: List[dict]
    recent_assets: List[AssetOut]
    pending_depreciation_runs: int


Token.model_rebuild()
