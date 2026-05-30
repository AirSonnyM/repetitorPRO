from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.entities import Assignment, Lesson, Payment, Submission, Subject, Topic, User, UserRole
from app.schemas.domain import (
    AssignmentCreate,
    AssignmentRead,
    AssignmentUpdate,
    DashboardStats,
    LessonCreate,
    LessonRead,
    LessonUpdate,
    PaymentCreate,
    PaymentRead,
    PaymentUpdate,
    SubjectCreate,
    SubjectRead,
    SubjectUpdate,
    SubmissionCreate,
    SubmissionRead,
    SubmissionUpdate,
    TopicCreate,
    TopicRead,
    TopicUpdate,
    UserCreate,
    UserRead,
    UserUpdate,
)
from app.schemas.common import MessageResponse, PaginatedResponse
from app.services import crud


router = APIRouter()


def ok_message(message: str):
    return MessageResponse(message=message, timestamp=datetime.utcnow())


@router.get("/health", tags=["System"])
def health():
    return {"status": "ok", "timestamp": datetime.utcnow()}


@router.get("/dashboard", response_model=DashboardStats, tags=["System"])
def get_dashboard(db: Session = Depends(get_db)):
    return crud.dashboard_stats(db)


@router.get("/users", response_model=PaginatedResponse[UserRead], tags=["Users"])
def get_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    role: UserRole | None = None,
    search: str | None = None,
    active: bool | None = None,
    db: Session = Depends(get_db),
):
    return crud.list_users(db, page, page_size, role, search, active)


@router.post("/users", response_model=UserRead, tags=["Users"])
def post_user(payload: UserCreate, db: Session = Depends(get_db)):
    return crud.create_user(db, payload)


@router.put("/users/{user_id}", response_model=UserRead, tags=["Users"])
def put_user(user_id: int, payload: UserUpdate, db: Session = Depends(get_db)):
    updated = crud.update_user(db, user_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return updated


@router.delete("/users/{user_id}", response_model=MessageResponse, tags=["Users"])
def delete_user(user_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, User, user_id):
        raise HTTPException(status_code=404, detail="User not found")
    return ok_message("User deleted")


@router.get("/subjects", response_model=PaginatedResponse[SubjectRead], tags=["Content"])
def get_subjects(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = None,
    db: Session = Depends(get_db),
):
    return crud.list_simple(db, Subject, SubjectRead, page, page_size, Subject.name, search)


@router.post("/subjects", response_model=SubjectRead, tags=["Content"])
def post_subject(payload: SubjectCreate, db: Session = Depends(get_db)):
    return crud.create_subject(db, payload)


@router.put("/subjects/{entity_id}", response_model=SubjectRead, tags=["Content"])
def put_subject(entity_id: int, payload: SubjectUpdate, db: Session = Depends(get_db)):
    updated = crud.update_subject(db, entity_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Subject not found")
    return updated


@router.delete("/subjects/{entity_id}", response_model=MessageResponse, tags=["Content"])
def delete_subject(entity_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, Subject, entity_id):
        raise HTTPException(status_code=404, detail="Subject not found")
    return ok_message("Subject deleted")


@router.get("/topics", response_model=PaginatedResponse[TopicRead], tags=["Content"])
def get_topics(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = None,
    db: Session = Depends(get_db),
):
    return crud.list_topics(db, page, page_size, search)


@router.post("/topics", response_model=TopicRead, tags=["Content"])
def post_topic(payload: TopicCreate, db: Session = Depends(get_db)):
    entity = crud.create_topic(db, payload)
    return crud.list_topics(db, 1, 1, None)["items"][0] if entity else None


@router.put("/topics/{entity_id}", response_model=TopicRead, tags=["Content"])
def put_topic(entity_id: int, payload: TopicUpdate, db: Session = Depends(get_db)):
    updated = crud.update_topic(db, entity_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Topic not found")
    row = crud.list_topics(db, 1, 1, updated.title)
    return next((item for item in row["items"] if item.id == entity_id), TopicRead(
        id=updated.id,
        tutor_id=updated.tutor_id,
        subject_id=updated.subject_id,
        title=updated.title,
        order_number=updated.order_number,
        description=updated.description,
        materials_count=updated.materials_count,
        homework_bank_count=updated.homework_bank_count,
        tutor_name=None,
        subject_name=None,
    ))


@router.delete("/topics/{entity_id}", response_model=MessageResponse, tags=["Content"])
def delete_topic(entity_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, Topic, entity_id):
        raise HTTPException(status_code=404, detail="Topic not found")
    return ok_message("Topic deleted")


@router.get("/lessons", response_model=PaginatedResponse[LessonRead], tags=["Lessons"])
def get_lessons(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    return crud.list_lessons(db, page, page_size, status, search)


@router.post("/lessons", response_model=LessonRead, tags=["Lessons"])
def post_lesson(payload: LessonCreate, db: Session = Depends(get_db)):
    entity = crud.create_lesson(db, payload)
    return crud.list_lessons(db, 1, 1, None)["items"][0] if entity else None


@router.put("/lessons/{entity_id}", response_model=LessonRead, tags=["Lessons"])
def put_lesson(entity_id: int, payload: LessonUpdate, db: Session = Depends(get_db)):
    updated = crud.update_lesson(db, entity_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Lesson not found")
    row = crud.list_lessons(db, 1, 100, None)
    return next(item for item in row["items"] if item.id == entity_id)


@router.delete("/lessons/{entity_id}", response_model=MessageResponse, tags=["Lessons"])
def delete_lesson(entity_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, Lesson, entity_id):
        raise HTTPException(status_code=404, detail="Lesson not found")
    return ok_message("Lesson deleted")


@router.get("/assignments", response_model=PaginatedResponse[AssignmentRead], tags=["Assignments"])
def get_assignments(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    return crud.list_assignments(db, page, page_size, status, search)


@router.post("/assignments", response_model=AssignmentRead, tags=["Assignments"])
def post_assignment(payload: AssignmentCreate, db: Session = Depends(get_db)):
    entity = crud.create_assignment(db, payload)
    row = crud.list_assignments(db, 1, 100, None)
    return next(item for item in row["items"] if item.id == entity.id)


@router.put("/assignments/{entity_id}", response_model=AssignmentRead, tags=["Assignments"])
def put_assignment(entity_id: int, payload: AssignmentUpdate, db: Session = Depends(get_db)):
    updated = crud.update_assignment(db, entity_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Assignment not found")
    row = crud.list_assignments(db, 1, 100, None)
    return next(item for item in row["items"] if item.id == entity_id)


@router.delete("/assignments/{entity_id}", response_model=MessageResponse, tags=["Assignments"])
def delete_assignment(entity_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, Assignment, entity_id):
        raise HTTPException(status_code=404, detail="Assignment not found")
    return ok_message("Assignment deleted")


@router.get("/submissions", response_model=PaginatedResponse[SubmissionRead], tags=["Submissions"])
def get_submissions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return crud.list_submissions(db, page, page_size)


@router.post("/submissions", response_model=SubmissionRead, tags=["Submissions"])
def post_submission(payload: SubmissionCreate, db: Session = Depends(get_db)):
    entity = crud.create_submission(db, payload)
    row = crud.list_submissions(db, 1, 100)
    return next(item for item in row["items"] if item.id == entity.id)


@router.put("/submissions/{entity_id}", response_model=SubmissionRead, tags=["Submissions"])
def put_submission(entity_id: int, payload: SubmissionUpdate, db: Session = Depends(get_db)):
    updated = crud.update_submission(db, entity_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Submission not found")
    row = crud.list_submissions(db, 1, 100)
    return next(item for item in row["items"] if item.id == entity_id)


@router.delete("/submissions/{entity_id}", response_model=MessageResponse, tags=["Submissions"])
def delete_submission(entity_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, Submission, entity_id):
        raise HTTPException(status_code=404, detail="Submission not found")
    return ok_message("Submission deleted")


@router.get("/payments", response_model=PaginatedResponse[PaymentRead], tags=["Payments"])
def get_payments(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = None,
    db: Session = Depends(get_db),
):
    return crud.list_payments(db, page, page_size, status)


@router.post("/payments", response_model=PaymentRead, tags=["Payments"])
def post_payment(payload: PaymentCreate, db: Session = Depends(get_db)):
    entity = crud.create_payment(db, payload)
    row = crud.list_payments(db, 1, 100, None)
    return next(item for item in row["items"] if item.id == entity.id)


@router.put("/payments/{entity_id}", response_model=PaymentRead, tags=["Payments"])
def put_payment(entity_id: int, payload: PaymentUpdate, db: Session = Depends(get_db)):
    updated = crud.update_payment(db, entity_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Payment not found")
    row = crud.list_payments(db, 1, 100, None)
    return next(item for item in row["items"] if item.id == entity_id)


@router.delete("/payments/{entity_id}", response_model=MessageResponse, tags=["Payments"])
def delete_payment(entity_id: int, db: Session = Depends(get_db)):
    if not crud.delete_entity(db, Payment, entity_id):
        raise HTTPException(status_code=404, detail="Payment not found")
    return ok_message("Payment deleted")
