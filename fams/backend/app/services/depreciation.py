"""
Depreciation calculation engine.
Supports:
  - SLM (Straight Line Method) per Companies Act Schedule II  (book depreciation)
  - WDV (Written Down Value) per Income Tax Act               (tax depreciation)
"""
from datetime import date
from typing import List, Tuple
from sqlalchemy.orm import Session
from app import models


def _days_in_fy_before_purchase(purchase_date: date, fy_start_month: int, period_year: int) -> int:
    """Return days remaining in the financial year after purchase (for pro-rata calc)."""
    # FY: fy_start_month/period_year  →  fy_start_month-1/(period_year+1)
    from dateutil.relativedelta import relativedelta
    fy_start = date(period_year, fy_start_month, 1)
    fy_end = fy_start + relativedelta(years=1) - relativedelta(days=1)
    effective_date = max(purchase_date, fy_start)
    if effective_date > fy_end:
        return 0
    return (fy_end - effective_date).days + 1


def _total_fy_days(fy_start_month: int, period_year: int) -> int:
    from dateutil.relativedelta import relativedelta
    fy_start = date(period_year, fy_start_month, 1)
    fy_end = fy_start + relativedelta(years=1) - relativedelta(days=1)
    return (fy_end - fy_start).days + 1


def calculate_slm_monthly(asset: models.Asset, period_month: int, period_year: int) -> float:
    """Monthly SLM depreciation for a single asset."""
    if asset.net_book_value <= asset.residual_value:
        return 0.0

    annual_dep = (asset.total_cost - asset.residual_value) / asset.useful_life_years

    # Pro-rata: if asset was added in this period month, charge only remaining days
    if (asset.capitalization_date
            and asset.capitalization_date.year == period_year
            and asset.capitalization_date.month == period_month):
        days_remaining = (date(period_year, period_month, 1).replace(
            day=28) - asset.capitalization_date).days + 1  # simplified
        # 180-day rule: if asset used <180 days in acquisition year, charge 50%
        fy_start_month = asset.entity.fy_start_month
        fy_days = _days_in_fy_before_purchase(asset.capitalization_date, fy_start_month, period_year)
        if fy_days < 180:
            annual_dep = annual_dep * 0.5

    monthly_dep = annual_dep / 12
    # Cap at remaining depreciable amount
    depreciable = asset.net_book_value - asset.residual_value
    return min(monthly_dep, depreciable)


def calculate_wdv_monthly(asset: models.Asset, period_month: int, period_year: int) -> float:
    """Monthly WDV depreciation for a single asset."""
    if asset.net_book_value <= asset.residual_value:
        return 0.0

    wdv_rate = asset.category.wdv_rate / 100.0  # e.g., 40% → 0.40
    annual_dep = asset.net_book_value * wdv_rate

    # 180-day rule for new assets
    if (asset.capitalization_date
            and asset.capitalization_date.year == period_year
            and asset.capitalization_date.month == period_month):
        fy_start_month = asset.entity.fy_start_month
        fy_days = _days_in_fy_before_purchase(asset.capitalization_date, fy_start_month, period_year)
        if fy_days < 180:
            annual_dep = annual_dep * 0.5

    monthly_dep = annual_dep / 12
    depreciable = asset.net_book_value - asset.residual_value
    return min(monthly_dep, depreciable)


def run_depreciation(
    db: Session,
    entity_id: int,
    run_type: str,
    period_month: int,
    period_year: int,
    user_id: int,
    notes: str = "",
) -> models.DepreciationRun:
    """Calculate depreciation for all active assets of an entity and create a run record."""

    # Check for existing run
    existing = (
        db.query(models.DepreciationRun)
        .filter(
            models.DepreciationRun.entity_id == entity_id,
            models.DepreciationRun.run_type == run_type,
            models.DepreciationRun.period_month == period_month,
            models.DepreciationRun.period_year == period_year,
        )
        .first()
    )
    if existing:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=400,
            detail=f"Depreciation run already exists for {period_month}/{period_year}",
        )

    # Fetch active assets with category and entity preloaded
    assets: List[models.Asset] = (
        db.query(models.Asset)
        .filter(
            models.Asset.entity_id == entity_id,
            models.Asset.status == models.AssetStatus.active,
        )
        .all()
    )

    dep_run = models.DepreciationRun(
        entity_id=entity_id,
        run_type=run_type,
        period_month=period_month,
        period_year=period_year,
        status=models.DepreciationRunStatus.pending_approval,
        notes=notes,
        created_by_id=user_id,
    )
    db.add(dep_run)
    db.flush()

    total_dep = 0.0
    records = []
    for asset in assets:
        if run_type == "book":
            dep_amount = calculate_slm_monthly(asset, period_month, period_year)
        else:
            dep_amount = calculate_wdv_monthly(asset, period_month, period_year)

        if dep_amount <= 0:
            continue

        record = models.DepreciationRecord(
            asset_id=asset.id,
            run_id=dep_run.id,
            opening_nbv=asset.net_book_value,
            depreciation_amount=round(dep_amount, 2),
            closing_nbv=round(asset.net_book_value - dep_amount, 2),
            method="slm" if run_type == "book" else "wdv",
        )
        records.append(record)
        total_dep += dep_amount

    db.add_all(records)
    dep_run.total_depreciation = round(total_dep, 2)
    dep_run.asset_count = len(records)
    db.commit()
    db.refresh(dep_run)
    return dep_run


def approve_depreciation_run(db: Session, run_id: int, approver_id: int) -> models.DepreciationRun:
    """Apply depreciation records to asset book values and mark run as approved."""
    from datetime import datetime

    dep_run = db.query(models.DepreciationRun).filter(models.DepreciationRun.id == run_id).first()
    if not dep_run:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Depreciation run not found")
    if dep_run.status != models.DepreciationRunStatus.pending_approval:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Run is not pending approval")

    for record in dep_run.records:
        asset = record.asset
        asset.accumulated_depreciation += record.depreciation_amount
        asset.net_book_value = round(asset.net_book_value - record.depreciation_amount, 2)

    dep_run.status = models.DepreciationRunStatus.approved
    dep_run.approved_by_id = approver_id
    dep_run.approved_at = datetime.utcnow()
    db.commit()
    db.refresh(dep_run)
    return dep_run
