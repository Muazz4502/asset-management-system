"""Seed initial data: default admin user, entities, and asset categories."""
from sqlalchemy.orm import Session
from app import models
from app.core.security import get_password_hash


CATEGORIES = [
    {"name": "Computers & Laptops", "schedule_ii_class": "Schedule II Part A", "slm_rate": 33.33, "wdv_rate": 40.0, "default_useful_life": 3},
    {"name": "Servers & Networking", "schedule_ii_class": "Schedule II Part A", "slm_rate": 16.67, "wdv_rate": 40.0, "default_useful_life": 6},
    {"name": "Furniture & Fixtures", "schedule_ii_class": "Schedule II Part A", "slm_rate": 10.0, "wdv_rate": 10.0, "default_useful_life": 10},
    {"name": "Office Equipment", "schedule_ii_class": "Schedule II Part A", "slm_rate": 20.0, "wdv_rate": 13.91, "default_useful_life": 5},
    {"name": "Vehicles", "schedule_ii_class": "Schedule II Part A", "slm_rate": 11.31, "wdv_rate": 25.89, "default_useful_life": 8},
    {"name": "Plant & Machinery - General", "schedule_ii_class": "Schedule II Part A", "slm_rate": 6.67, "wdv_rate": 15.0, "default_useful_life": 15},
    {"name": "Electrical Installations", "schedule_ii_class": "Schedule II Part A", "slm_rate": 10.0, "wdv_rate": 10.0, "default_useful_life": 10},
    {"name": "Buildings", "schedule_ii_class": "Schedule II Part A", "slm_rate": 3.17, "wdv_rate": 10.0, "default_useful_life": 30},
    {"name": "Intangible Assets - Software", "schedule_ii_class": "Schedule II Part B", "slm_rate": 25.0, "wdv_rate": 25.0, "default_useful_life": 4},
    {"name": "Leasehold Improvements", "schedule_ii_class": "Schedule II Part A", "slm_rate": 10.0, "wdv_rate": 10.0, "default_useful_life": 10},
]


def seed_data(db: Session) -> None:
    # Seed categories
    if not db.query(models.AssetCategory).first():
        for cat_data in CATEGORIES:
            db.add(models.AssetCategory(**cat_data))
        db.commit()

    # Seed default entity
    if not db.query(models.Entity).first():
        entity = models.Entity(
            name="Acme Technologies Pvt. Ltd.",
            cin="U72200MH2020PTC123456",
            pan="AABCA1234A",
            gst="27AABCA1234A1ZS",
            address="5th Floor, Tech Park, Bandra Kurla Complex, Mumbai - 400051",
            fy_start_month=4,
            capitalization_threshold=5000.0,
            residual_value_pct=5.0,
        )
        db.add(entity)
        db.commit()
        db.refresh(entity)

    # Seed admin user
    if not db.query(models.User).first():
        entity = db.query(models.Entity).first()
        admin = models.User(
            email="admin@fams.in",
            full_name="System Administrator",
            hashed_password=get_password_hash("admin123"),
            role=models.UserRole.system_admin,
            entity_id=entity.id if entity else None,
        )
        finance_mgr = models.User(
            email="finance@fams.in",
            full_name="Priya Sharma",
            hashed_password=get_password_hash("finance123"),
            role=models.UserRole.finance_manager,
            entity_id=entity.id if entity else None,
        )
        db.add_all([admin, finance_mgr])
        db.commit()

    # Seed sample employees
    if not db.query(models.Employee).first():
        entity = db.query(models.Entity).first()
        employees = [
            models.Employee(keka_id="EMP001", name="Rahul Verma", email="rahul@acme.in", department="Engineering", designation="Senior Engineer", location="Mumbai", entity_id=entity.id if entity else None),
            models.Employee(keka_id="EMP002", name="Anita Krishnan", email="anita@acme.in", department="Finance", designation="Finance Executive", location="Mumbai", entity_id=entity.id if entity else None),
            models.Employee(keka_id="EMP003", name="Sanjay Patel", email="sanjay@acme.in", department="HR", designation="HR Manager", location="Pune", entity_id=entity.id if entity else None),
            models.Employee(keka_id="EMP004", name="Deepa Nair", email="deepa@acme.in", department="Sales", designation="Sales Manager", location="Bangalore", entity_id=entity.id if entity else None),
        ]
        db.add_all(employees)
        db.commit()

    print("✓ Seed data loaded")
