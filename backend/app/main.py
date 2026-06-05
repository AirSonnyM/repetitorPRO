from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.api.routes import router
from app.core.config import settings
from app.db.migrations import migrate_legacy_schema
from app.db.seed import seed_database
from app.db.session import SessionLocal, engine
from app.models.entities import Base

OPENAPI_TAGS = [
    {"name": "System", "description": "Служебные методы и общая сводка системы."},
    {"name": "Users", "description": "Пользователи, роли и учебные профили."},
    {"name": "Content", "description": "Предметы и темы образовательного контента."},
    {"name": "Lessons", "description": "Расписание, статусы и проведение уроков."},
    {"name": "Assignments", "description": "Домашние задания и сроки их выполнения."},
    {"name": "Submissions", "description": "Сдачи учеников, проверки и оценки."},
    {"name": "Payments", "description": "Оплаты, комиссии и выплаты репетиторам."},
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        migrate_legacy_schema(db, recreate_demo_data=settings.seed_demo_data)
    if settings.seed_demo_data:
        with SessionLocal() as db:
            seed_database(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
    openapi_tags=OPENAPI_TAGS,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")
