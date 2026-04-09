import enum
from datetime import datetime, date
from sqlalchemy import (
    Column, Integer, String, Float, Date, DateTime, Boolean,
    ForeignKey, Text, JSON, Enum as SAEnum
)
from sqlalchemy.orm import relationship
from app.database import Base


class UserRole(str, enum.Enum):
    finance_manager = "finance_manager"
    finance_executive = "finance_executive"
    hr_admin = "hr_admin"
    department_head = "department_head"
    system_admin = "system_admin"
    auditor = "auditor"


class AssetStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    transferred = "transferred"
    under_maintenance = "under_maintenance"
    impaired = "impaired"
    disposed = "disposed"
    written_off = "written_off"
    retired = "retired"


class DepreciationRunStatus(str, enum.Enum):
    draft = "draft"
    pending_approval = "pending_approval"
    approved = "approved"
    rejected = "rejected"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(SAEnum(UserRole), nullable=False, default=UserRole.finance_executive)
    entity_id = Column(Integer, ForeignKey("entities.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    entity = relationship("Entity", back_populates="users")


class Entity(Base):
    __tablename__ = "entities"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    cin = Column(String)
    pan = Column(String)
    gst = Column(String)
    address = Column(Text)
    fy_start_month = Column(Integer, default=4)
    capitalization_threshold = Column(Float, default=5000.0)
    residual_value_pct = Column(Float, default=5.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="entity")
    assets = relationship("Asset", back_populates="entity")
    depreciation_runs = relationship("DepreciationRun", back_populates="entity")


class AssetCategory(Base):
    __tablename__ = "asset_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    schedule_ii_class = Column(String)
    slm_rate = Column(Float)        # Annual SLM rate as %
    wdv_rate = Column(Float)        # Annual WDV rate as %
    default_useful_life = Column(Integer)  # Years
    default_residual_pct = Column(Float, default=5.0)
    is_active = Column(Boolean, default=True)

    assets = relationship("Asset", back_populates="category")


class Asset(Base):
    __tablename__ = "assets"

    id = Column(Integer, primary_key=True, index=True)
    asset_code = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text)
    category_id = Column(Integer, ForeignKey("asset_categories.id"), nullable=False)
    entity_id = Column(Integer, ForeignKey("entities.id"), nullable=False)

    # Financial details
    purchase_date = Column(Date, nullable=False)
    invoice_number = Column(String)
    vendor = Column(String)
    cost = Column(Float, nullable=False)
    installation_cost = Column(Float, default=0.0)
    total_cost = Column(Float, nullable=False)
    residual_value = Column(Float, nullable=False)
    useful_life_years = Column(Integer, nullable=False)

    # Accumulated values
    accumulated_depreciation = Column(Float, default=0.0)
    net_book_value = Column(Float, nullable=False)

    # Location & assignment
    location = Column(String)
    department = Column(String)
    serial_number = Column(String)
    status = Column(SAEnum(AssetStatus), default=AssetStatus.draft)

    # Dates
    capitalization_date = Column(Date, nullable=True)
    warranty_expiry = Column(Date, nullable=True)

    # Zoho integration
    zoho_item_id = Column(String, nullable=True)

    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    category = relationship("AssetCategory", back_populates="assets")
    entity = relationship("Entity", back_populates="assets")
    created_by = relationship("User", foreign_keys=[created_by_id])
    depreciation_records = relationship("DepreciationRecord", back_populates="asset")
    assignments = relationship("AssetAssignment", back_populates="asset")
    maintenance_logs = relationship("MaintenanceLog", back_populates="asset")
    audit_logs = relationship("AuditLog", back_populates="asset")


class DepreciationRun(Base):
    __tablename__ = "depreciation_runs"

    id = Column(Integer, primary_key=True, index=True)
    entity_id = Column(Integer, ForeignKey("entities.id"), nullable=False)
    run_type = Column(String, nullable=False)   # "book" or "tax"
    period_month = Column(Integer, nullable=False)
    period_year = Column(Integer, nullable=False)
    total_depreciation = Column(Float, default=0.0)
    asset_count = Column(Integer, default=0)
    status = Column(SAEnum(DepreciationRunStatus), default=DepreciationRunStatus.draft)
    approved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    notes = Column(Text)
    zoho_journal_id = Column(String, nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    entity = relationship("Entity", back_populates="depreciation_runs")
    records = relationship("DepreciationRecord", back_populates="run")
    created_by = relationship("User", foreign_keys=[created_by_id])
    approved_by = relationship("User", foreign_keys=[approved_by_id])


class DepreciationRecord(Base):
    __tablename__ = "depreciation_records"

    id = Column(Integer, primary_key=True, index=True)
    asset_id = Column(Integer, ForeignKey("assets.id"), nullable=False)
    run_id = Column(Integer, ForeignKey("depreciation_runs.id"), nullable=False)
    opening_nbv = Column(Float, nullable=False)
    depreciation_amount = Column(Float, nullable=False)
    closing_nbv = Column(Float, nullable=False)
    method = Column(String)  # slm or wdv

    asset = relationship("Asset", back_populates="depreciation_records")
    run = relationship("DepreciationRun", back_populates="records")


class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    keka_id = Column(String, unique=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String)
    department = Column(String)
    designation = Column(String)
    location = Column(String)
    reporting_manager = Column(String)
    status = Column(String, default="active")  # active, separated, on_leave
    entity_id = Column(Integer, ForeignKey("entities.id"), nullable=True)
    synced_at = Column(DateTime, default=datetime.utcnow)

    assignments = relationship("AssetAssignment", back_populates="employee")


class AssetAssignment(Base):
    __tablename__ = "asset_assignments"

    id = Column(Integer, primary_key=True, index=True)
    asset_id = Column(Integer, ForeignKey("assets.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False)
    assigned_date = Column(Date, nullable=False)
    returned_date = Column(Date, nullable=True)
    status = Column(String, default="active")  # active, returned
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    asset = relationship("Asset", back_populates="assignments")
    employee = relationship("Employee", back_populates="assignments")


class MaintenanceLog(Base):
    __tablename__ = "maintenance_logs"

    id = Column(Integer, primary_key=True, index=True)
    asset_id = Column(Integer, ForeignKey("assets.id"), nullable=False)
    maintenance_date = Column(Date, nullable=False)
    maintenance_type = Column(String)  # preventive, corrective
    cost = Column(Float, default=0.0)
    vendor = Column(String)
    notes = Column(Text)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    asset = relationship("Asset", back_populates="maintenance_logs")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String)
    entity_id = Column(Integer)
    asset_id = Column(Integer, ForeignKey("assets.id"), nullable=True)
    action = Column(String)
    old_value = Column(JSON, nullable=True)
    new_value = Column(JSON, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    asset = relationship("Asset", back_populates="audit_logs")
    user = relationship("User")
