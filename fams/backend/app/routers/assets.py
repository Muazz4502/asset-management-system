from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from typing import List, Optional
from datetime import date
import qrcode, io, base64
from app.database import get_db
from app.core.dependencies import get_current_active_user
from app import models, schemas

router = APIRouter(prefix="/api/assets", tags=["assets"])


def _generate_asset_code(db: Session, entity_id: int, category_id: int) -> str:
    cat = db.query(models.AssetCategory).filter(models.AssetCategory.id == category_id).first()
    prefix = "".join(w[0] for w in (cat.name if cat else "ASSET").split())[:3].upper()
    count = db.query(models.Asset).filter(models.Asset.entity_id == entity_id).count()
    return f"{prefix}-{entity_id:02d}-{count + 1:04d}"


@router.get("", response_model=List[schemas.AssetOut])
def list_assets(
    entity_id: Optional[int] = None,
    status: Optional[str] = None,
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    q = db.query(models.Asset).options(
        joinedload(models.Asset.category),
        joinedload(models.Asset.entity),
    )
    if entity_id:
        q = q.filter(models.Asset.entity_id == entity_id)
    elif current_user.role == models.UserRole.finance_executive and current_user.entity_id:
        q = q.filter(models.Asset.entity_id == current_user.entity_id)
    if status:
        q = q.filter(models.Asset.status == status)
    if category_id:
        q = q.filter(models.Asset.category_id == category_id)
    if search:
        q = q.filter(
            or_(
                models.Asset.name.ilike(f"%{search}%"),
                models.Asset.asset_code.ilike(f"%{search}%"),
                models.Asset.vendor.ilike(f"%{search}%"),
            )
        )
    return q.order_by(models.Asset.created_at.desc()).offset(skip).limit(limit).all()


@router.post("", response_model=schemas.AssetOut)
def create_asset(
    payload: schemas.AssetCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    cat = db.query(models.AssetCategory).filter(models.AssetCategory.id == payload.category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    entity = db.query(models.Entity).filter(models.Entity.id == payload.entity_id).first()
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")

    total_cost = payload.cost + payload.installation_cost
    residual_value = round(total_cost * (cat.default_residual_pct / 100), 2)
    useful_life = payload.useful_life_years or cat.default_useful_life

    asset = models.Asset(
        asset_code=_generate_asset_code(db, payload.entity_id, payload.category_id),
        name=payload.name,
        description=payload.description,
        category_id=payload.category_id,
        entity_id=payload.entity_id,
        purchase_date=payload.purchase_date,
        invoice_number=payload.invoice_number,
        vendor=payload.vendor,
        cost=payload.cost,
        installation_cost=payload.installation_cost,
        total_cost=total_cost,
        residual_value=residual_value,
        useful_life_years=useful_life,
        net_book_value=total_cost,
        location=payload.location,
        department=payload.department,
        serial_number=payload.serial_number,
        warranty_expiry=payload.warranty_expiry,
        created_by_id=current_user.id,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


@router.get("/{asset_id}", response_model=schemas.AssetOut)
def get_asset(asset_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    asset = (
        db.query(models.Asset)
        .options(joinedload(models.Asset.category), joinedload(models.Asset.entity))
        .filter(models.Asset.id == asset_id)
        .first()
    )
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset


@router.put("/{asset_id}", response_model=schemas.AssetOut)
def update_asset(
    asset_id: int,
    payload: schemas.AssetUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    old_values = {c.name: getattr(asset, c.name) for c in asset.__table__.columns}
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(asset, k, v)

    db.commit()
    db.refresh(asset)
    return asset


@router.post("/{asset_id}/capitalize", response_model=schemas.AssetOut)
def capitalize_asset(
    asset_id: int,
    payload: schemas.AssetCapitalize,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.status != models.AssetStatus.draft:
        raise HTTPException(status_code=400, detail="Only draft assets can be capitalized")

    asset.status = models.AssetStatus.active
    asset.capitalization_date = payload.capitalization_date
    db.commit()
    db.refresh(asset)
    return asset


@router.get("/{asset_id}/qr")
def get_asset_qr(asset_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    asset = db.query(models.Asset).filter(models.Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    qr_data = f"FAMS|{asset.asset_code}|{asset.name}|{asset.entity_id}"
    img = qrcode.make(qr_data)
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode()
    return {"qr_base64": encoded, "asset_code": asset.asset_code}


@router.get("/{asset_id}/depreciation-records", response_model=List[schemas.DepreciationRecordOut])
def get_asset_depreciation(asset_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return (
        db.query(models.DepreciationRecord)
        .filter(models.DepreciationRecord.asset_id == asset_id)
        .order_by(models.DepreciationRecord.id.desc())
        .all()
    )


@router.get("/{asset_id}/assignments", response_model=List[schemas.AssignmentOut])
def get_asset_assignments(asset_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return (
        db.query(models.AssetAssignment)
        .options(joinedload(models.AssetAssignment.employee))
        .filter(models.AssetAssignment.asset_id == asset_id)
        .order_by(models.AssetAssignment.assigned_date.desc())
        .all()
    )


@router.get("/{asset_id}/maintenance", response_model=List[schemas.MaintenanceOut])
def get_asset_maintenance(asset_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return (
        db.query(models.MaintenanceLog)
        .filter(models.MaintenanceLog.asset_id == asset_id)
        .order_by(models.MaintenanceLog.maintenance_date.desc())
        .all()
    )


@router.post("/{asset_id}/maintenance", response_model=schemas.MaintenanceOut)
def add_maintenance(
    asset_id: int,
    payload: schemas.MaintenanceCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    log = models.MaintenanceLog(
        asset_id=asset_id,
        maintenance_date=payload.maintenance_date,
        maintenance_type=payload.maintenance_type,
        cost=payload.cost,
        vendor=payload.vendor,
        notes=payload.notes,
        created_by_id=current_user.id,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log
