from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List
from app.database import get_db
from app.core.dependencies import get_current_active_user
from app import models, schemas
from app.services.depreciation import run_depreciation, approve_depreciation_run

router = APIRouter(prefix="/api/depreciation", tags=["depreciation"])


@router.get("/runs", response_model=List[schemas.DepreciationRunOut])
def list_runs(
    entity_id: int = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    q = db.query(models.DepreciationRun).options(
        joinedload(models.DepreciationRun.entity),
        joinedload(models.DepreciationRun.records),
    )
    if entity_id:
        q = q.filter(models.DepreciationRun.entity_id == entity_id)
    elif current_user.entity_id:
        q = q.filter(models.DepreciationRun.entity_id == current_user.entity_id)
    return q.order_by(models.DepreciationRun.created_at.desc()).limit(50).all()


@router.post("/runs", response_model=schemas.DepreciationRunOut)
def create_run(
    payload: schemas.DepreciationRunCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    if current_user.role not in [
        models.UserRole.finance_manager,
        models.UserRole.system_admin,
    ]:
        raise HTTPException(status_code=403, detail="Only Finance Managers can initiate depreciation runs")
    return run_depreciation(
        db,
        entity_id=payload.entity_id,
        run_type=payload.run_type,
        period_month=payload.period_month,
        period_year=payload.period_year,
        user_id=current_user.id,
        notes=payload.notes or "",
    )


@router.get("/runs/{run_id}", response_model=schemas.DepreciationRunOut)
def get_run(run_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    run = (
        db.query(models.DepreciationRun)
        .options(
            joinedload(models.DepreciationRun.records).joinedload(models.DepreciationRecord.asset),
            joinedload(models.DepreciationRun.entity),
        )
        .filter(models.DepreciationRun.id == run_id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.post("/runs/{run_id}/approve", response_model=schemas.DepreciationRunOut)
def approve_run(
    run_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    if current_user.role not in [models.UserRole.finance_manager, models.UserRole.system_admin]:
        raise HTTPException(status_code=403, detail="Only Finance Managers can approve depreciation runs")
    return approve_depreciation_run(db, run_id, current_user.id)


@router.post("/runs/{run_id}/reject")
def reject_run(
    run_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    if current_user.role not in [models.UserRole.finance_manager, models.UserRole.system_admin]:
        raise HTTPException(status_code=403, detail="Only Finance Managers can reject depreciation runs")
    run = db.query(models.DepreciationRun).filter(models.DepreciationRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    if run.status != models.DepreciationRunStatus.pending_approval:
        raise HTTPException(status_code=400, detail="Run is not pending approval")
    run.status = models.DepreciationRunStatus.rejected
    db.commit()
    return {"message": "Run rejected"}
