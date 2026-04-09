from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.core.dependencies import get_current_active_user
from app import models, schemas

router = APIRouter(prefix="/api/entities", tags=["entities"])


@router.get("", response_model=List[schemas.EntityOut])
def list_entities(db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return db.query(models.Entity).filter(models.Entity.is_active == True).all()


@router.post("", response_model=schemas.EntityOut)
def create_entity(payload: schemas.EntityCreate, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    entity = models.Entity(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


@router.get("/{entity_id}", response_model=schemas.EntityOut)
def get_entity(entity_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    entity = db.query(models.Entity).filter(models.Entity.id == entity_id).first()
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    return entity


@router.put("/{entity_id}", response_model=schemas.EntityOut)
def update_entity(entity_id: int, payload: schemas.EntityCreate, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    entity = db.query(models.Entity).filter(models.Entity.id == entity_id).first()
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(entity, k, v)
    db.commit()
    db.refresh(entity)
    return entity


@router.get("/{entity_id}/categories", response_model=List[schemas.CategoryOut])
def list_categories(entity_id: int, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return db.query(models.AssetCategory).filter(models.AssetCategory.is_active == True).all()


@router.post("/categories", response_model=schemas.CategoryOut)
def create_category(payload: schemas.CategoryCreate, db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    cat = models.AssetCategory(**payload.model_dump())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.get("/categories/all", response_model=List[schemas.CategoryOut])
def all_categories(db: Session = Depends(get_db), _=Depends(get_current_active_user)):
    return db.query(models.AssetCategory).filter(models.AssetCategory.is_active == True).all()
