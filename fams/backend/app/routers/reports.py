from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
from datetime import date
import io
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from app.database import get_db
from app.core.dependencies import get_current_active_user
from app import models, schemas

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/dashboard", response_model=schemas.DashboardStats)
def dashboard(
    entity_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user),
):
    q = db.query(models.Asset)
    if entity_id:
        q = q.filter(models.Asset.entity_id == entity_id)
    elif current_user.entity_id:
        q = q.filter(models.Asset.entity_id == current_user.entity_id)

    all_assets = q.options(joinedload(models.Asset.category), joinedload(models.Asset.entity)).all()

    total_assets = len(all_assets)
    active_assets = sum(1 for a in all_assets if a.status == models.AssetStatus.active)
    draft_assets = sum(1 for a in all_assets if a.status == models.AssetStatus.draft)
    total_cost = sum(a.total_cost for a in all_assets)
    total_nbv = sum(a.net_book_value for a in all_assets)
    total_accum_dep = sum(a.accumulated_depreciation for a in all_assets)

    # Category breakdown
    cat_map: dict = {}
    for a in all_assets:
        cat_name = a.category.name if a.category else "Unknown"
        cat_map.setdefault(cat_name, {"name": cat_name, "count": 0, "value": 0.0})
        cat_map[cat_name]["count"] += 1
        cat_map[cat_name]["value"] += a.net_book_value

    # Status breakdown
    status_map: dict = {}
    for a in all_assets:
        s = a.status.value
        status_map.setdefault(s, {"status": s, "count": 0})
        status_map[s]["count"] += 1

    # Pending runs
    pending_runs_q = db.query(models.DepreciationRun).filter(
        models.DepreciationRun.status == models.DepreciationRunStatus.pending_approval
    )
    if entity_id:
        pending_runs_q = pending_runs_q.filter(models.DepreciationRun.entity_id == entity_id)
    elif current_user.entity_id:
        pending_runs_q = pending_runs_q.filter(models.DepreciationRun.entity_id == current_user.entity_id)

    recent = sorted(all_assets, key=lambda a: a.created_at, reverse=True)[:5]

    return schemas.DashboardStats(
        total_assets=total_assets,
        active_assets=active_assets,
        draft_assets=draft_assets,
        total_cost=round(total_cost, 2),
        total_net_book_value=round(total_nbv, 2),
        total_accumulated_depreciation=round(total_accum_dep, 2),
        assets_by_category=list(cat_map.values()),
        assets_by_status=list(status_map.values()),
        recent_assets=recent,
        pending_depreciation_runs=pending_runs_q.count(),
    )


@router.get("/far/download")
def download_far(
    entity_id: int,
    fy_year: int,
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user),
):
    """Generate Fixed Asset Register (FAR) as Excel download."""
    entity = db.query(models.Entity).filter(models.Entity.id == entity_id).first()
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")

    assets = (
        db.query(models.Asset)
        .options(joinedload(models.Asset.category))
        .filter(models.Asset.entity_id == entity_id)
        .filter(models.Asset.status.in_([
            models.AssetStatus.active,
            models.AssetStatus.disposed,
            models.AssetStatus.retired,
        ]))
        .all()
    )

    wb = Workbook()
    ws = wb.active
    ws.title = f"FAR FY{fy_year}-{str(fy_year + 1)[2:]}"

    # Header styling
    header_fill = PatternFill(start_color="1E3A5F", end_color="1E3A5F", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=9)
    thin = Side(border_style="thin", color="000000")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    headers = [
        "Asset Code", "Asset Description", "Category", "Date of Acquisition",
        "Original Cost (INR)", "Additions FY", "Disposals FY",
        "Opening Accum. Dep.", "Dep. for the Year", "Closing Accum. Dep.",
        "Opening NBV", "Closing NBV", "Useful Life Remaining (Yrs)",
        "Location", "Custodian",
    ]
    ws.append(headers)
    for col_num, _ in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_num)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", wrap_text=True)
        cell.border = border
        ws.column_dimensions[cell.column_letter].width = 18

    # Data rows
    fy_start = date(fy_year, entity.fy_start_month, 1)
    from dateutil.relativedelta import relativedelta
    fy_end = fy_start + relativedelta(years=1) - relativedelta(days=1)

    for asset in assets:
        # Calculate FY-specific depreciation from records
        fy_dep = sum(
            r.depreciation_amount
            for r in asset.depreciation_records
            if (r.run and r.run.period_year == fy_year
                and r.run.status == models.DepreciationRunStatus.approved)
        )

        # Simplified opening values
        opening_accum = asset.accumulated_depreciation - fy_dep
        opening_nbv = asset.total_cost - opening_accum
        closing_nbv = asset.net_book_value
        remaining_life = max(0, asset.useful_life_years - (
            (fy_end - asset.purchase_date).days / 365 if asset.purchase_date else 0
        ))

        # Current custodian
        active_assign = next(
            (a for a in asset.assignments if a.status == "active"), None
        )
        custodian = active_assign.employee.name if active_assign and active_assign.employee else "—"

        row = [
            asset.asset_code,
            asset.name,
            asset.category.name if asset.category else "—",
            asset.purchase_date.strftime("%d/%m/%Y") if asset.purchase_date else "—",
            round(asset.total_cost, 2),
            0.0,  # Additions (simplified)
            0.0,  # Disposals (simplified)
            round(opening_accum, 2),
            round(fy_dep, 2),
            round(asset.accumulated_depreciation, 2),
            round(opening_nbv, 2),
            round(closing_nbv, 2),
            round(remaining_life, 1),
            asset.location or "—",
            custodian,
        ]
        ws.append(row)
        row_num = ws.max_row
        for col_num in range(1, len(headers) + 1):
            cell = ws.cell(row=row_num, column=col_num)
            cell.border = border
            cell.alignment = Alignment(horizontal="center")

    # Summary row
    ws.append([])
    ws.append(["", "TOTAL", "", "",
                f"=SUM(E2:E{ws.max_row-1})", "", "",
                f"=SUM(H2:H{ws.max_row-1})", f"=SUM(I2:I{ws.max_row-1})",
                f"=SUM(J2:J{ws.max_row-1})", f"=SUM(K2:K{ws.max_row-1})",
                f"=SUM(L2:L{ws.max_row-1})", "", "", ""])

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"FAR_{entity.name.replace(' ', '_')}_FY{fy_year}-{str(fy_year + 1)[2:]}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/depreciation-schedule")
def depreciation_schedule(
    entity_id: int,
    fy_year: int,
    run_type: str = "book",
    db: Session = Depends(get_db),
    _=Depends(get_current_active_user),
):
    """Return depreciation schedule data for the given FY."""
    runs = (
        db.query(models.DepreciationRun)
        .options(joinedload(models.DepreciationRun.records).joinedload(models.DepreciationRecord.asset))
        .filter(
            models.DepreciationRun.entity_id == entity_id,
            models.DepreciationRun.period_year == fy_year,
            models.DepreciationRun.run_type == run_type,
            models.DepreciationRun.status == models.DepreciationRunStatus.approved,
        )
        .all()
    )

    schedule = {}
    for run in runs:
        for rec in run.records:
            asset_code = rec.asset.asset_code if rec.asset else "?"
            if asset_code not in schedule:
                schedule[asset_code] = {
                    "asset_code": asset_code,
                    "asset_name": rec.asset.name if rec.asset else "?",
                    "total_depreciation": 0.0,
                    "monthly": {},
                }
            schedule[asset_code]["total_depreciation"] += rec.depreciation_amount
            schedule[asset_code]["monthly"][run.period_month] = rec.depreciation_amount

    return {"fy_year": fy_year, "run_type": run_type, "schedule": list(schedule.values())}
