from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import date
from app.database import get_db
from app.core.dependencies import get_current_active_user
from app import models, schemas

router = APIRouter(prefix="/api/employees", tags=["employees"])


@router.get("", response_model=List[schemas.EmployeeOut])
def list_employees(
    entity_id: Optional[int] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user),
):
    q = db.query(models.Employee)
    if entity_id:
        q = q.filter(models.Employee.entity_id == entity_id)
    if search:
        q = q.filter(models.Employee.name.ilike(f"%{search}%"))
    return q.filter(models.Employee.status == "active").order_by(models.Employee.name).all()


@router.post("", response_model=schemas.EmployeeOut)
def create_employee(
    payload: schemas.EmployeeCreate,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user),
):
    emp = models.Employee(**payload.model_dump())
    db.add(emp)
    db.commit()
    db.refresh(emp)
    return emp


@router.get("/{employee_id}", response_model=schemas.EmployeeOut)
def get_employee(employee_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    emp = db.query(models.Employee).filter(models.Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    return emp


@router.get("/{employee_id}/assets", response_model=List[schemas.AssignmentOut])
def get_employee_assets(employee_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return (
        db.query(models.AssetAssignment)
        .options(joinedload(models.AssetAssignment.asset).joinedload(models.Asset.category))
        .filter(
            models.AssetAssignment.employee_id == employee_id,
            models.AssetAssignment.status == "active",
        )
        .all()
    )


@router.post("/assignments", response_model=schemas.AssignmentOut)
def assign_asset(
    payload: schemas.AssignmentCreate,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user),
):
    # Check asset exists and is active
    asset = db.query(models.Asset).filter(models.Asset.id == payload.asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.status != models.AssetStatus.active:
        raise HTTPException(status_code=400, detail="Only active assets can be assigned")

    # Un-assign existing
    existing = (
        db.query(models.AssetAssignment)
        .filter(
            models.AssetAssignment.asset_id == payload.asset_id,
            models.AssetAssignment.status == "active",
        )
        .first()
    )
    if existing:
        existing.status = "returned"
        existing.returned_date = payload.assigned_date

    assignment = models.AssetAssignment(
        asset_id=payload.asset_id,
        employee_id=payload.employee_id,
        assigned_date=payload.assigned_date,
        notes=payload.notes,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    return assignment


@router.post("/assignments/{assignment_id}/return")
def return_asset(
    assignment_id: int,
    returned_date: date = None,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user),
):
    assignment = db.query(models.AssetAssignment).filter(models.AssetAssignment.id == assignment_id).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    assignment.status = "returned"
    assignment.returned_date = returned_date or date.today()
    db.commit()
    return {"message": "Asset returned successfully"}
