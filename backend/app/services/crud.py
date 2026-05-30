from __future__ import annotations

from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.entities import (
    Assignment,
    ParentProfile,
    Payment,
    StudentProfile,
    Subject,
    Submission,
    Topic,
    TutorProfile,
    User,
    UserRole,
    Lesson,
)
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


def paginate(query, db: Session, page: int, page_size: int):
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(query.offset((page - 1) * page_size).limit(page_size)).all()
    return rows, int(total or 0)


def _apply_user_profile(db: Session, user: User, payload: UserCreate | UserUpdate):
    if payload.role == UserRole.tutor:
        if not user.tutor_profile:
            user.tutor_profile = TutorProfile()
        user.tutor_profile.education = getattr(payload, "education", None)
        user.tutor_profile.experience_years = getattr(payload, "experience_years", None)
        user.tutor_profile.is_verified = getattr(payload, "is_verified", False) or False
        user.tutor_profile.bio = getattr(payload, "bio", None)
        user.student_profile = None
        user.parent_profile = None
    elif payload.role == UserRole.student:
        if not user.student_profile:
            user.student_profile = StudentProfile()
        user.student_profile.grade = getattr(payload, "grade", None)
        user.student_profile.goals = getattr(payload, "goals", None)
        user.tutor_profile = None
        user.parent_profile = None
    elif payload.role == UserRole.parent:
        if not user.parent_profile:
            user.parent_profile = ParentProfile()
        user.parent_profile.relationship_label = getattr(payload, "relationship_label", None)
        user.tutor_profile = None
        user.student_profile = None
    else:
        user.tutor_profile = None
        user.student_profile = None
        user.parent_profile = None


def _user_to_schema(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        education=user.tutor_profile.education if user.tutor_profile else None,
        experience_years=user.tutor_profile.experience_years if user.tutor_profile else None,
        is_verified=user.tutor_profile.is_verified if user.tutor_profile else None,
        bio=user.tutor_profile.bio if user.tutor_profile else None,
        grade=user.student_profile.grade if user.student_profile else None,
        goals=user.student_profile.goals if user.student_profile else None,
        relationship_label=user.parent_profile.relationship_label if user.parent_profile else None,
    )


def list_users(db: Session, page: int, page_size: int, role: UserRole | None, search: str | None, active: bool | None):
    query = (
        select(User)
        .options(joinedload(User.tutor_profile), joinedload(User.student_profile), joinedload(User.parent_profile))
        .order_by(User.created_at.desc())
    )
    if role:
        query = query.where(User.role == role)
    if active is not None:
        query = query.where(User.is_active == active)
    if search:
        pattern = f"%{search.lower()}%"
        query = query.where(func.lower(User.full_name).like(pattern) | func.lower(User.email).like(pattern))
    rows, total = paginate(query, db, page, page_size)
    return {"items": [_user_to_schema(row) for row in rows], "total": total}


def create_user(db: Session, payload: UserCreate):
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        role=payload.role,
        is_active=payload.is_active,
    )
    db.add(user)
    db.flush()
    _apply_user_profile(db, user, payload)
    db.commit()
    db.refresh(user)
    return _user_to_schema(user)


def update_user(db: Session, user_id: int, payload: UserUpdate):
    user = db.get(User, user_id)
    if not user:
        return None
    data = payload.model_dump(exclude_unset=True)
    role = data.get("role", user.role)
    for field in ["full_name", "email", "phone", "is_active"]:
        if field in data:
            setattr(user, field, data[field])
    user.role = role
    class Adapter:
        pass
    adapted = Adapter()
    for key, value in data.items():
        setattr(adapted, key, value)
    adapted.role = role
    _apply_user_profile(db, user, adapted)
    db.commit()
    db.refresh(user)
    return _user_to_schema(user)


def delete_entity(db: Session, model, entity_id: int) -> bool:
    entity = db.get(model, entity_id)
    if not entity:
        return False
    db.delete(entity)
    db.commit()
    return True


def list_simple(db: Session, model, schema, page: int, page_size: int, search_field=None, search: str | None = None):
    query = select(model).order_by(model.id.desc())
    if search and search_field is not None:
        query = query.where(func.lower(search_field).like(f"%{search.lower()}%"))
    rows, total = paginate(query, db, page, page_size)
    return {"items": [schema.model_validate(row) for row in rows], "total": total}


def create_subject(db: Session, payload: SubjectCreate):
    entity = Subject(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return SubjectRead.model_validate(entity)


def update_subject(db: Session, entity_id: int, payload: SubjectUpdate):
    entity = db.get(Subject, entity_id)
    if not entity:
        return None
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return SubjectRead.model_validate(entity)


def list_topics(db: Session, page: int, page_size: int, search: str | None):
    query = select(Topic).options(joinedload(Topic.tutor).joinedload(TutorProfile.user), joinedload(Topic.subject)).order_by(Topic.id.desc())
    if search:
        query = query.where(func.lower(Topic.title).like(f"%{search.lower()}%"))
    rows, total = paginate(query, db, page, page_size)
    items = [
        TopicRead(
            id=row.id,
            tutor_id=row.tutor_id,
            subject_id=row.subject_id,
            title=row.title,
            order_number=row.order_number,
            description=row.description,
            materials_count=row.materials_count,
            homework_bank_count=row.homework_bank_count,
            tutor_name=row.tutor.user.full_name if row.tutor and row.tutor.user else None,
            subject_name=row.subject.name if row.subject else None,
        )
        for row in rows
    ]
    return {"items": items, "total": total}


def create_topic(db: Session, payload: TopicCreate):
    entity = Topic(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_topic(db: Session, entity_id: int, payload: TopicUpdate):
    entity = db.get(Topic, entity_id)
    if not entity:
        return None
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return entity


def list_lessons(db: Session, page: int, page_size: int, status=None, search: str | None = None):
    query = (
        select(Lesson)
        .options(
            joinedload(Lesson.tutor).joinedload(TutorProfile.user),
            joinedload(Lesson.student).joinedload(StudentProfile.user),
            joinedload(Lesson.topic),
        )
        .order_by(Lesson.starts_at.desc())
    )
    if status:
        query = query.where(Lesson.status == status)
    rows, total = paginate(query, db, page, page_size)
    items = [
        LessonRead(
            id=row.id,
            topic_id=row.topic_id,
            tutor_id=row.tutor_id,
            student_id=row.student_id,
            starts_at=row.starts_at,
            duration_minutes=row.duration_minutes,
            format=row.format,
            status=row.status,
            notes=row.notes,
            tutor_name=row.tutor.user.full_name if row.tutor and row.tutor.user else None,
            student_name=row.student.user.full_name if row.student and row.student.user else None,
            topic_title=row.topic.title if row.topic else None,
        )
        for row in rows
    ]
    return {"items": items, "total": total}


def create_lesson(db: Session, payload: LessonCreate):
    entity = Lesson(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_lesson(db: Session, entity_id: int, payload: LessonUpdate):
    entity = db.get(Lesson, entity_id)
    if not entity:
        return None
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return entity


def list_assignments(db: Session, page: int, page_size: int, status=None, search: str | None = None):
    query = (
        select(Assignment)
        .options(
            joinedload(Assignment.lesson).joinedload(Lesson.tutor).joinedload(TutorProfile.user),
            joinedload(Assignment.lesson).joinedload(Lesson.student).joinedload(StudentProfile.user),
        )
        .order_by(Assignment.due_at.asc())
    )
    if status:
        query = query.where(Assignment.status == status)
    if search:
        query = query.where(func.lower(Assignment.title).like(f"%{search.lower()}%"))
    rows, total = paginate(query, db, page, page_size)
    items = [
        AssignmentRead(
            id=row.id,
            lesson_id=row.lesson_id,
            title=row.title,
            description=row.description,
            max_score=float(row.max_score),
            due_at=row.due_at,
            status=row.status,
            tutor_name=row.lesson.tutor.user.full_name if row.lesson and row.lesson.tutor and row.lesson.tutor.user else None,
            student_name=row.lesson.student.user.full_name if row.lesson and row.lesson.student and row.lesson.student.user else None,
            lesson_starts_at=row.lesson.starts_at if row.lesson else None,
        )
        for row in rows
    ]
    return {"items": items, "total": total}


def create_assignment(db: Session, payload: AssignmentCreate):
    entity = Assignment(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_assignment(db: Session, entity_id: int, payload: AssignmentUpdate):
    entity = db.get(Assignment, entity_id)
    if not entity:
        return None
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return entity


def list_submissions(db: Session, page: int, page_size: int):
    query = (
        select(Submission)
        .options(
            joinedload(Submission.assignment)
            .joinedload(Assignment.lesson)
            .joinedload(Lesson.student)
            .joinedload(StudentProfile.user),
            joinedload(Submission.assignment)
            .joinedload(Assignment.lesson)
            .joinedload(Lesson.tutor)
            .joinedload(TutorProfile.user),
        )
        .order_by(Submission.id.desc())
    )
    rows, total = paginate(query, db, page, page_size)
    items = [
        SubmissionRead(
            id=row.id,
            assignment_id=row.assignment_id,
            submitted_at=row.submitted_at,
            answer_text=row.answer_text,
            file_url=row.file_url,
            score=row.score,
            teacher_comment=row.teacher_comment,
            checked_at=row.checked_at,
            assignment_title=row.assignment.title if row.assignment else None,
            student_name=row.assignment.lesson.student.user.full_name if row.assignment and row.assignment.lesson and row.assignment.lesson.student and row.assignment.lesson.student.user else None,
            tutor_name=row.assignment.lesson.tutor.user.full_name if row.assignment and row.assignment.lesson and row.assignment.lesson.tutor and row.assignment.lesson.tutor.user else None,
            lesson_starts_at=row.assignment.lesson.starts_at if row.assignment and row.assignment.lesson else None,
        )
        for row in rows
    ]
    return {"items": items, "total": total}


def create_submission(db: Session, payload: SubmissionCreate):
    entity = Submission(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_submission(db: Session, entity_id: int, payload: SubmissionUpdate):
    entity = db.get(Submission, entity_id)
    if not entity:
        return None
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return entity


def list_payments(db: Session, page: int, page_size: int, status=None):
    query = (
        select(Payment)
        .options(
            joinedload(Payment.lesson).joinedload(Lesson.tutor).joinedload(TutorProfile.user),
            joinedload(Payment.lesson).joinedload(Lesson.student).joinedload(StudentProfile.user),
        )
        .order_by(Payment.id.desc())
    )
    if status:
        query = query.where(Payment.status == status)
    rows, total = paginate(query, db, page, page_size)
    items = [
        PaymentRead(
            id=row.id,
            lesson_id=row.lesson_id,
            amount=float(row.amount),
            platform_fee=float(row.platform_fee),
            tutor_payout=float(row.tutor_payout),
            status=row.status,
            transaction_code=row.transaction_code,
            paid_at=row.paid_at,
            tutor_name=row.lesson.tutor.user.full_name if row.lesson and row.lesson.tutor and row.lesson.tutor.user else None,
            student_name=row.lesson.student.user.full_name if row.lesson and row.lesson.student and row.lesson.student.user else None,
            lesson_starts_at=row.lesson.starts_at if row.lesson else None,
        )
        for row in rows
    ]
    return {"items": items, "total": total}


def create_payment(db: Session, payload: PaymentCreate):
    entity = Payment(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_payment(db: Session, entity_id: int, payload: PaymentUpdate):
    entity = db.get(Payment, entity_id)
    if not entity:
        return None
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return entity


def dashboard_stats(db: Session):
    users_total = db.scalar(select(func.count()).select_from(User)) or 0
    tutors_total = db.scalar(select(func.count()).select_from(User).where(User.role == UserRole.tutor)) or 0
    students_total = db.scalar(select(func.count()).select_from(User).where(User.role == UserRole.student)) or 0
    active_lessons = db.scalar(select(func.count()).select_from(Lesson).where(Lesson.status.in_(["scheduled", "completed"]))) or 0
    assignments_open = db.scalar(select(func.count()).select_from(Assignment).where(Assignment.status.in_(["assigned", "in_review"]))) or 0
    payments_pending = db.scalar(select(func.count()).select_from(Payment).where(Payment.status == "pending")) or 0
    revenue_total = db.scalar(select(func.coalesce(func.sum(Payment.platform_fee), 0))) or 0
    payout_total = db.scalar(select(func.coalesce(func.sum(Payment.tutor_payout), 0))) or 0
    return DashboardStats(
        users_total=int(users_total),
        tutors_total=int(tutors_total),
        students_total=int(students_total),
        active_lessons=int(active_lessons),
        assignments_open=int(assignments_open),
        payments_pending=int(payments_pending),
        revenue_total=float(revenue_total),
        payout_total=float(payout_total),
    )
