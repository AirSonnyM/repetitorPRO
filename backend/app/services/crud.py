from __future__ import annotations

from collections import defaultdict
from datetime import datetime

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.entities import (
    Assignment,
    ParentProfile,
    ParentStudentLink,
    Payment,
    PaymentStatus,
    StudentProfile,
    StudentSubjectLink,
    StudentTutorLink,
    Subject,
    Submission,
    Topic,
    TutorProfile,
    User,
    UserRole,
    Lesson,
    LessonStatus,
)
from app.schemas.domain import (
    AnalyticsOverview,
    AnalyticsSeriesPoint,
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

SUBJECT_GROUPS = {
    "stem": {"математика", "информатика", "физика"},
    "humanities": {"русский язык", "литература", "история", "обществознание"},
    "languages": {"английский язык", "немецкий язык", "французский язык", "испанский язык"},
}


def _apply_period(query, model_field, period_start: datetime | None, period_end: datetime | None):
    if period_start:
        query = query.where(model_field >= period_start)
    if period_end:
        query = query.where(model_field <= period_end)
    return query


def paginate(query, db: Session, page: int, page_size: int):
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(query.offset((page - 1) * page_size).limit(page_size)).all()
    return rows, int(total or 0)


def _normalize_subject_name(value: str) -> str:
    return " ".join(value.strip().lower().split())


def _subject_group(name: str) -> str | None:
    normalized = _normalize_subject_name(name)
    for group_name, values in SUBJECT_GROUPS.items():
        if normalized in values:
            return group_name
    return None


def _ensure_tutor_exists(db: Session, tutor_id: int):
    tutor = db.get(TutorProfile, tutor_id)
    if not tutor:
        raise ValueError("Указанный репетитор не найден")
    return tutor


def _validate_subject_specialization(
    db: Session,
    tutor_id: int,
    subject_name: str,
    *,
    exclude_subject_id: int | None = None,
):
    target_group = _subject_group(subject_name)
    if not target_group:
        return

    query = select(Subject).where(Subject.tutor_id == tutor_id)
    if exclude_subject_id is not None:
        query = query.where(Subject.id != exclude_subject_id)
    existing_subjects = db.scalars(query).all()

    incompatible = [
        subject.name
        for subject in existing_subjects
        if (group := _subject_group(subject.name)) is not None and group != target_group
    ]
    if incompatible:
        raise ValueError(
            "Репетитору можно назначать только смежные предметы. "
            f"У него уже есть: {', '.join(sorted(incompatible))}."
        )


def _subject_to_schema(subject: Subject) -> SubjectRead:
    return SubjectRead(
        id=subject.id,
        name=subject.name,
        tutor_id=subject.tutor_id,
        tutor_name=subject.tutor.user.full_name if subject.tutor and subject.tutor.user else None,
    )


def _topic_to_schema(topic: Topic) -> TopicRead:
    return TopicRead(
        id=topic.id,
        tutor_id=topic.tutor_id,
        subject_id=topic.subject_id,
        title=topic.title,
        order_number=topic.order_number,
        description=topic.description,
        materials_count=topic.materials_count,
        homework_bank_count=topic.homework_bank_count,
        tutor_name=topic.tutor.user.full_name if topic.tutor and topic.tutor.user else None,
        subject_name=topic.subject.name if topic.subject else None,
    )


def _lesson_to_schema(lesson: Lesson) -> LessonRead:
    return LessonRead(
        id=lesson.id,
        topic_id=lesson.topic_id,
        tutor_id=lesson.tutor_id,
        student_id=lesson.student_id,
        starts_at=lesson.starts_at,
        duration_minutes=lesson.duration_minutes,
        format=lesson.format,
        status=lesson.status,
        notes=lesson.notes,
        tutor_name=lesson.tutor.user.full_name if lesson.tutor and lesson.tutor.user else None,
        student_name=lesson.student.user.full_name if lesson.student and lesson.student.user else None,
        topic_title=lesson.topic.title if lesson.topic else None,
    )


def _assignment_to_schema(assignment: Assignment) -> AssignmentRead:
    return AssignmentRead(
        id=assignment.id,
        lesson_id=assignment.lesson_id,
        title=assignment.title,
        description=assignment.description,
        max_score=float(assignment.max_score),
        due_at=assignment.due_at,
        status=assignment.status,
        tutor_name=assignment.lesson.tutor.user.full_name if assignment.lesson and assignment.lesson.tutor and assignment.lesson.tutor.user else None,
        student_name=assignment.lesson.student.user.full_name if assignment.lesson and assignment.lesson.student and assignment.lesson.student.user else None,
        lesson_starts_at=assignment.lesson.starts_at if assignment.lesson else None,
    )


def _submission_to_schema(submission: Submission) -> SubmissionRead:
    assignment = submission.assignment
    lesson = assignment.lesson if assignment else None
    return SubmissionRead(
        id=submission.id,
        assignment_id=submission.assignment_id,
        submitted_at=submission.submitted_at,
        answer_text=submission.answer_text,
        file_url=submission.file_url,
        score=submission.score,
        teacher_comment=submission.teacher_comment,
        checked_at=submission.checked_at,
        assignment_title=assignment.title if assignment else None,
        student_name=lesson.student.user.full_name if lesson and lesson.student and lesson.student.user else None,
        tutor_name=lesson.tutor.user.full_name if lesson and lesson.tutor and lesson.tutor.user else None,
        lesson_starts_at=lesson.starts_at if lesson else None,
    )


def _payment_to_schema(payment: Payment) -> PaymentRead:
    lesson = payment.lesson
    return PaymentRead(
        id=payment.id,
        lesson_id=payment.lesson_id,
        amount=float(payment.amount),
        platform_fee=float(payment.platform_fee),
        tutor_payout=float(payment.tutor_payout),
        status=payment.status,
        transaction_code=payment.transaction_code,
        paid_at=payment.paid_at,
        tutor_name=lesson.tutor.user.full_name if lesson and lesson.tutor and lesson.tutor.user else None,
        student_name=lesson.student.user.full_name if lesson and lesson.student and lesson.student.user else None,
        lesson_starts_at=lesson.starts_at if lesson else None,
    )


def _ensure_subject_matches_tutor(db: Session, subject_id: int, tutor_id: int):
    subject = db.get(Subject, subject_id)
    if not subject:
        raise ValueError("Предмет не найден")
    if subject.tutor_id != tutor_id:
        raise ValueError("Выбранный предмет закреплён за другим репетитором")
    return subject


def get_topic_read(db: Session, entity_id: int) -> TopicRead | None:
    row = db.scalar(
        select(Topic)
        .options(joinedload(Topic.tutor).joinedload(TutorProfile.user), joinedload(Topic.subject))
        .where(Topic.id == entity_id)
    )
    return _topic_to_schema(row) if row else None


def get_lesson_read(db: Session, entity_id: int) -> LessonRead | None:
    row = db.scalar(
        select(Lesson)
        .options(
            joinedload(Lesson.tutor).joinedload(TutorProfile.user),
            joinedload(Lesson.student).joinedload(StudentProfile.user),
            joinedload(Lesson.topic),
        )
        .where(Lesson.id == entity_id)
    )
    return _lesson_to_schema(row) if row else None


def get_assignment_read(db: Session, entity_id: int) -> AssignmentRead | None:
    row = db.scalar(
        select(Assignment)
        .options(
            joinedload(Assignment.lesson).joinedload(Lesson.tutor).joinedload(TutorProfile.user),
            joinedload(Assignment.lesson).joinedload(Lesson.student).joinedload(StudentProfile.user),
        )
        .where(Assignment.id == entity_id)
    )
    return _assignment_to_schema(row) if row else None


def get_submission_read(db: Session, entity_id: int) -> SubmissionRead | None:
    row = db.scalar(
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
        .where(Submission.id == entity_id)
    )
    return _submission_to_schema(row) if row else None


def get_payment_read(db: Session, entity_id: int) -> PaymentRead | None:
    row = db.scalar(
        select(Payment)
        .options(
            joinedload(Payment.lesson).joinedload(Lesson.tutor).joinedload(TutorProfile.user),
            joinedload(Payment.lesson).joinedload(Lesson.student).joinedload(StudentProfile.user),
        )
        .where(Payment.id == entity_id)
    )
    return _payment_to_schema(row) if row else None


def _ensure_topic_matches_tutor(db: Session, topic_id: int, tutor_id: int):
    topic = db.get(Topic, topic_id)
    if not topic:
        raise ValueError("Тема не найдена")
    if topic.tutor_id != tutor_id:
        raise ValueError("Выбранная тема закреплена за другим репетитором")
    return topic


def _apply_user_profile(db: Session, user: User, payload: UserCreate | UserUpdate):
    if payload.role == UserRole.tutor:
        if not user.tutor_profile:
            user.tutor_profile = TutorProfile()
        user.tutor_profile.education = getattr(payload, "education", None)
        user.tutor_profile.experience_years = getattr(payload, "experience_years", None)
        user.tutor_profile.is_verified = getattr(payload, "is_verified", False) or False
        user.tutor_profile.bio = getattr(payload, "bio", None)
        user.tutor_profile.work_experience = getattr(payload, "work_experience", None)
        user.tutor_profile.lesson_price = getattr(payload, "lesson_price", None)
        user.tutor_profile.lesson_format_preference = getattr(payload, "lesson_format_preference", None)
        user.tutor_profile.comment = getattr(payload, "comment", None)
        user.student_profile = None
        user.parent_profile = None
    elif payload.role == UserRole.student:
        if not user.student_profile:
            user.student_profile = StudentProfile()
        user.student_profile.grade = getattr(payload, "grade", None)
        user.student_profile.goals = getattr(payload, "goals", None)
        user.student_profile.comment = getattr(payload, "comment", None)
        user.tutor_profile = None
        user.parent_profile = None
    elif payload.role == UserRole.parent:
        if not user.parent_profile:
            user.parent_profile = ParentProfile()
        user.parent_profile.relationship_label = getattr(payload, "relationship_label", None)
        user.parent_profile.comment = getattr(payload, "comment", None)
        user.tutor_profile = None
        user.student_profile = None
    else:
        user.tutor_profile = None
        user.student_profile = None
        user.parent_profile = None


def _validate_user_ids_by_role(db: Session, user_ids: list[int], role: UserRole):
    if not user_ids:
        return []
    rows = db.scalars(select(User).where(User.id.in_(user_ids), User.role == role)).all()
    found_ids = {row.id for row in rows}
    missing = [user_id for user_id in user_ids if user_id not in found_ids]
    if missing:
        raise ValueError(f"Не найдены пользователи роли {role.value}: {', '.join(map(str, missing))}")
    return rows


def _ensure_profile_for_user(user: User):
    if user.role == UserRole.parent and not user.parent_profile:
        user.parent_profile = ParentProfile()
    if user.role == UserRole.student and not user.student_profile:
        user.student_profile = StudentProfile()
    if user.role == UserRole.tutor and not user.tutor_profile:
        user.tutor_profile = TutorProfile()


def _sync_student_subjects(db: Session, user: User, subject_ids: list[int] | None):
    if not user.student_profile or subject_ids is None:
        return
    target_ids = list(dict.fromkeys(subject_ids))
    if target_ids:
        existing_subjects = db.scalars(select(Subject).where(Subject.id.in_(target_ids))).all()
        found_ids = {subject.id for subject in existing_subjects}
        missing = [subject_id for subject_id in target_ids if subject_id not in found_ids]
        if missing:
            raise ValueError(f"Не найдены предметы: {', '.join(map(str, missing))}")
    user.student_profile.subject_links[:] = [
        StudentSubjectLink(student_user_id=user.id, subject_id=subject_id)
        for subject_id in target_ids
    ]


def _sync_student_tutors(db: Session, user: User, tutor_ids: list[int] | None):
    if not user.student_profile or tutor_ids is None:
        return
    target_ids = list(dict.fromkeys(tutor_ids))
    tutor_users = _validate_user_ids_by_role(db, target_ids, UserRole.tutor)
    for tutor_user in tutor_users:
        _ensure_profile_for_user(tutor_user)
    user.student_profile.tutor_links[:] = [
        StudentTutorLink(student_user_id=user.id, tutor_user_id=tutor_id)
        for tutor_id in target_ids
    ]


def _sync_student_parents(db: Session, user: User, parent_ids: list[int] | None):
    if not user.student_profile or parent_ids is None:
        return
    target_ids = list(dict.fromkeys(parent_ids))
    parents = _validate_user_ids_by_role(db, target_ids, UserRole.parent)
    for parent in parents:
        _ensure_profile_for_user(parent)
    relation_by_parent_id = {
        parent.id: parent.parent_profile.relationship_label if parent.parent_profile else None
        for parent in parents
    }
    user.student_profile.parent_links[:] = [
        ParentStudentLink(
            parent_user_id=parent_id,
            student_user_id=user.id,
            relationship_label=relation_by_parent_id.get(parent_id),
        )
        for parent_id in target_ids
    ]


def _sync_parent_children(db: Session, user: User, child_ids: list[int] | None):
    if not user.parent_profile or child_ids is None:
        return
    target_ids = list(dict.fromkeys(child_ids))
    student_users = _validate_user_ids_by_role(db, target_ids, UserRole.student)
    for student_user in student_users:
        _ensure_profile_for_user(student_user)
    user.parent_profile.student_links[:] = [
        ParentStudentLink(
            parent_user_id=user.id,
            student_user_id=child_id,
            relationship_label=user.parent_profile.relationship_label,
        )
        for child_id in target_ids
    ]


def _sync_tutor_subjects(db: Session, user: User, subject_names: list[str] | None):
    if not user.tutor_profile or subject_names is None:
        return

    cleaned_names: list[str] = []
    seen_names: set[str] = set()
    target_groups: set[str] = set()
    for value in subject_names:
        candidate = " ".join(value.strip().split())
        if not candidate:
            continue
        normalized = _normalize_subject_name(candidate)
        if normalized in seen_names:
            continue
        group = _subject_group(candidate)
        if group:
            target_groups.add(group)
        seen_names.add(normalized)
        cleaned_names.append(candidate)

    if len(target_groups) > 1:
        raise ValueError("Репетитору можно назначать только смежные предметы внутри одного направления")

    current_subjects = list(user.tutor_profile.subjects)
    current_by_name = {_normalize_subject_name(subject.name): subject for subject in current_subjects}
    target_names = {_normalize_subject_name(name): name for name in cleaned_names}

    for normalized_name, subject in current_by_name.items():
        if normalized_name not in target_names:
            if subject.topics:
                raise ValueError(f"Нельзя убрать предмет «{subject.name}», пока у него есть темы")
            db.delete(subject)

    for normalized_name, name in target_names.items():
        if normalized_name not in current_by_name:
            db.add(Subject(name=name, tutor_id=user.id))


def _user_to_schema(user: User) -> UserRead:
    subject_links = sorted(
        user.student_profile.subject_links if user.student_profile else [],
        key=lambda link: (link.subject.name.lower() if link.subject else "", link.subject_id),
    )
    tutor_links = sorted(
        user.student_profile.tutor_links if user.student_profile else [],
        key=lambda link: (link.tutor.user.full_name.lower() if link.tutor and link.tutor.user else "", link.tutor_user_id),
    )
    parent_links = sorted(
        user.student_profile.parent_links if user.student_profile else [],
        key=lambda link: (link.parent.user.full_name.lower() if link.parent and link.parent.user else "", link.parent_user_id),
    )
    child_links = sorted(
        user.parent_profile.student_links if user.parent_profile else [],
        key=lambda link: (link.student.user.full_name.lower() if link.student and link.student.user else "", link.student_user_id),
    )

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
        work_experience=user.tutor_profile.work_experience if user.tutor_profile else None,
        lesson_price=float(user.tutor_profile.lesson_price) if user.tutor_profile and user.tutor_profile.lesson_price is not None else None,
        lesson_format_preference=user.tutor_profile.lesson_format_preference if user.tutor_profile else None,
        grade=user.student_profile.grade if user.student_profile else None,
        goals=user.student_profile.goals if user.student_profile else None,
        relationship_label=user.parent_profile.relationship_label if user.parent_profile else None,
        comment=(
            user.tutor_profile.comment if user.tutor_profile else
            user.student_profile.comment if user.student_profile else
            user.parent_profile.comment if user.parent_profile else
            None
        ),
        subject_ids=[link.subject_id for link in subject_links] if user.student_profile else [subject.id for subject in sorted(user.tutor_profile.subjects, key=lambda item: item.name.lower())] if user.tutor_profile else [],
        subject_names=[link.subject.name for link in subject_links if link.subject] if user.student_profile else [subject.name for subject in sorted(user.tutor_profile.subjects, key=lambda item: item.name.lower())] if user.tutor_profile else [],
        tutor_ids=[link.tutor_user_id for link in tutor_links],
        tutor_names=[link.tutor.user.full_name for link in tutor_links if link.tutor and link.tutor.user],
        parent_ids=[link.parent_user_id for link in parent_links],
        parent_names=[link.parent.user.full_name for link in parent_links if link.parent and link.parent.user],
        child_ids=[link.student_user_id for link in child_links],
        child_names=[link.student.user.full_name for link in child_links if link.student and link.student.user],
    )


def list_users(db: Session, page: int, page_size: int, role: UserRole | None, search: str | None, active: bool | None):
    query = (
        select(User)
        .options(
            selectinload(User.tutor_profile).selectinload(TutorProfile.subjects),
            selectinload(User.student_profile).selectinload(StudentProfile.subject_links).joinedload(StudentSubjectLink.subject),
            selectinload(User.student_profile).selectinload(StudentProfile.tutor_links).joinedload(StudentTutorLink.tutor).joinedload(TutorProfile.user),
            selectinload(User.student_profile).selectinload(StudentProfile.parent_links).joinedload(ParentStudentLink.parent).joinedload(ParentProfile.user),
            selectinload(User.parent_profile).selectinload(ParentProfile.student_links).joinedload(ParentStudentLink.student).joinedload(StudentProfile.user),
        )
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
    if payload.role == UserRole.student:
        _sync_student_subjects(db, user, payload.subject_ids)
        _sync_student_tutors(db, user, payload.tutor_ids)
        _sync_student_parents(db, user, payload.parent_ids)
    elif payload.role == UserRole.parent:
        _sync_parent_children(db, user, payload.child_ids)
    elif payload.role == UserRole.tutor:
        _sync_tutor_subjects(db, user, payload.subject_names)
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
    if role == UserRole.student:
        _sync_student_subjects(db, user, data.get("subject_ids"))
        _sync_student_tutors(db, user, data.get("tutor_ids"))
        _sync_student_parents(db, user, data.get("parent_ids"))
    elif role == UserRole.parent:
        _sync_parent_children(db, user, data.get("child_ids"))
    elif role == UserRole.tutor:
        _sync_tutor_subjects(db, user, data.get("subject_names"))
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


def list_subjects(db: Session, page: int, page_size: int, search: str | None):
    query = select(Subject).options(joinedload(Subject.tutor).joinedload(TutorProfile.user)).order_by(Subject.id.desc())
    if search:
        pattern = f"%{search.lower()}%"
        query = query.where(func.lower(Subject.name).like(pattern))
    rows, total = paginate(query, db, page, page_size)
    return {"items": [_subject_to_schema(row) for row in rows], "total": total}


def create_subject(db: Session, payload: SubjectCreate):
    _ensure_tutor_exists(db, payload.tutor_id)
    _validate_subject_specialization(db, payload.tutor_id, payload.name)
    duplicate = db.scalar(
        select(Subject).where(
            func.lower(Subject.name) == _normalize_subject_name(payload.name),
            Subject.tutor_id == payload.tutor_id,
        )
    )
    if duplicate:
        raise ValueError("У этого репетитора такой предмет уже существует")
    entity = Subject(name=payload.name.strip(), tutor_id=payload.tutor_id)
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return _subject_to_schema(entity)


def update_subject(db: Session, entity_id: int, payload: SubjectUpdate):
    entity = db.get(Subject, entity_id)
    if not entity:
        return None
    data = payload.model_dump(exclude_unset=True)
    tutor_id = int(data.get("tutor_id", entity.tutor_id))
    name = str(data.get("name", entity.name)).strip()
    _ensure_tutor_exists(db, tutor_id)
    _validate_subject_specialization(db, tutor_id, name, exclude_subject_id=entity_id)
    duplicate = db.scalar(
        select(Subject).where(
            Subject.id != entity_id,
            func.lower(Subject.name) == _normalize_subject_name(name),
            Subject.tutor_id == tutor_id,
        )
    )
    if duplicate:
        raise ValueError("У этого репетитора такой предмет уже существует")
    entity.name = name
    entity.tutor_id = tutor_id
    db.commit()
    db.refresh(entity)
    return _subject_to_schema(entity)


def list_topics(db: Session, page: int, page_size: int, search: str | None):
    query = select(Topic).options(joinedload(Topic.tutor).joinedload(TutorProfile.user), joinedload(Topic.subject)).order_by(Topic.id.desc())
    if search:
        query = query.where(func.lower(Topic.title).like(f"%{search.lower()}%"))
    rows, total = paginate(query, db, page, page_size)
    items = [_topic_to_schema(row) for row in rows]
    return {"items": items, "total": total}


def create_topic(db: Session, payload: TopicCreate):
    _ensure_tutor_exists(db, payload.tutor_id)
    _ensure_subject_matches_tutor(db, payload.subject_id, payload.tutor_id)
    entity = Topic(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_topic(db: Session, entity_id: int, payload: TopicUpdate):
    entity = db.get(Topic, entity_id)
    if not entity:
        return None
    data = payload.model_dump(exclude_unset=True)
    tutor_id = int(data.get("tutor_id", entity.tutor_id))
    subject_id = int(data.get("subject_id", entity.subject_id))
    _ensure_tutor_exists(db, tutor_id)
    _ensure_subject_matches_tutor(db, subject_id, tutor_id)
    for key, value in data.items():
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
    items = [_lesson_to_schema(row) for row in rows]
    return {"items": items, "total": total}


def create_lesson(db: Session, payload: LessonCreate):
    _ensure_tutor_exists(db, payload.tutor_id)
    _ensure_topic_matches_tutor(db, payload.topic_id, payload.tutor_id)
    entity = Lesson(**payload.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def update_lesson(db: Session, entity_id: int, payload: LessonUpdate):
    entity = db.get(Lesson, entity_id)
    if not entity:
        return None
    data = payload.model_dump(exclude_unset=True)
    tutor_id = int(data.get("tutor_id", entity.tutor_id))
    topic_id = int(data.get("topic_id", entity.topic_id))
    _ensure_tutor_exists(db, tutor_id)
    _ensure_topic_matches_tutor(db, topic_id, tutor_id)
    for key, value in data.items():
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
    items = [_assignment_to_schema(row) for row in rows]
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
    items = [_submission_to_schema(row) for row in rows]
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
    items = [_payment_to_schema(row) for row in rows]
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


def analytics_overview(db: Session, period_start: datetime | None = None, period_end: datetime | None = None):
    total_payments_amount = db.scalar(
        _apply_period(select(func.coalesce(func.sum(Payment.amount), 0)), Payment.paid_at, period_start, period_end)
    ) or 0
    total_platform_fee = db.scalar(
        _apply_period(select(func.coalesce(func.sum(Payment.platform_fee), 0)), Payment.paid_at, period_start, period_end)
    ) or 0
    total_tutor_payout = db.scalar(
        _apply_period(select(func.coalesce(func.sum(Payment.tutor_payout), 0)), Payment.paid_at, period_start, period_end)
    ) or 0

    paid_payments_count = db.scalar(
        _apply_period(select(func.count()).where(Payment.status == "paid"), Payment.paid_at, period_start, period_end)
    ) or 0
    pending_payments_count = db.scalar(
        _apply_period(select(func.count()).where(Payment.status == "pending"), Payment.paid_at, period_start, period_end)
    ) or 0
    failed_payments_count = db.scalar(
        _apply_period(select(func.count()).where(Payment.status == "failed"), Payment.paid_at, period_start, period_end)
    ) or 0
    refunded_payments_count = db.scalar(
        _apply_period(select(func.count()).where(Payment.status == "refunded"), Payment.paid_at, period_start, period_end)
    ) or 0
    average_paid_check = db.scalar(
        _apply_period(select(func.coalesce(func.avg(Payment.amount), 0)).where(Payment.status == "paid"), Payment.paid_at, period_start, period_end)
    ) or 0

    new_users_total = db.scalar(_apply_period(select(func.count()).select_from(User), User.created_at, period_start, period_end)) or 0
    new_tutors_total = db.scalar(
        _apply_period(select(func.count()).select_from(User).where(User.role == UserRole.tutor), User.created_at, period_start, period_end)
    ) or 0
    new_students_total = db.scalar(
        _apply_period(select(func.count()).select_from(User).where(User.role == UserRole.student), User.created_at, period_start, period_end)
    ) or 0
    lessons_total = db.scalar(_apply_period(select(func.count()).select_from(Lesson), Lesson.starts_at, period_start, period_end)) or 0
    completed_lessons_total = db.scalar(
        _apply_period(select(func.count()).select_from(Lesson).where(Lesson.status == "completed"), Lesson.starts_at, period_start, period_end)
    ) or 0

    payments_rows = db.execute(
        _apply_period(
            select(
                func.date(Payment.paid_at).label("bucket"),
                func.coalesce(func.sum(Payment.amount), 0).label("payments_amount"),
                func.coalesce(func.sum(Payment.platform_fee), 0).label("platform_fee"),
                func.coalesce(func.sum(Payment.tutor_payout), 0).label("tutor_payout"),
                func.coalesce(func.sum(case((Payment.status == "paid", 1), else_=0)), 0).label("paid_payments"),
            ).group_by(func.date(Payment.paid_at)).order_by(func.date(Payment.paid_at)),
            Payment.paid_at,
            period_start,
            period_end,
        )
    ).all()

    users_rows = db.execute(
        _apply_period(
            select(
                func.date(User.created_at).label("bucket"),
                func.count(User.id).label("new_users"),
            ).group_by(func.date(User.created_at)).order_by(func.date(User.created_at)),
            User.created_at,
            period_start,
            period_end,
        )
    ).all()

    grouped: dict[str, dict[str, float | int]] = defaultdict(lambda: {
        "payments_amount": 0.0,
        "platform_fee": 0.0,
        "tutor_payout": 0.0,
        "paid_payments": 0,
        "new_users": 0,
    })

    for row in payments_rows:
        if row.bucket is None:
            continue
        bucket = str(row.bucket)
        grouped[bucket]["payments_amount"] = float(row.payments_amount or 0)
        grouped[bucket]["platform_fee"] = float(row.platform_fee or 0)
        grouped[bucket]["tutor_payout"] = float(row.tutor_payout or 0)
        grouped[bucket]["paid_payments"] = int(row.paid_payments or 0)

    for row in users_rows:
        if row.bucket is None:
            continue
        bucket = str(row.bucket)
        grouped[bucket]["new_users"] = int(row.new_users or 0)

    series = [
        AnalyticsSeriesPoint(
            date=date_key,
            payments_amount=float(values["payments_amount"]),
            platform_fee=float(values["platform_fee"]),
            tutor_payout=float(values["tutor_payout"]),
            paid_payments=int(values["paid_payments"]),
            new_users=int(values["new_users"]),
        )
        for date_key, values in sorted(grouped.items(), key=lambda item: item[0])
    ]

    return AnalyticsOverview(
        period_start=period_start,
        period_end=period_end,
        total_payments_amount=float(total_payments_amount),
        total_platform_fee=float(total_platform_fee),
        total_tutor_payout=float(total_tutor_payout),
        paid_payments_count=int(paid_payments_count or 0),
        pending_payments_count=int(pending_payments_count or 0),
        failed_payments_count=int(failed_payments_count or 0),
        refunded_payments_count=int(refunded_payments_count or 0),
        average_paid_check=float(average_paid_check),
        new_users_total=int(new_users_total),
        new_tutors_total=int(new_tutors_total),
        new_students_total=int(new_students_total),
        lessons_total=int(lessons_total),
        completed_lessons_total=int(completed_lessons_total),
        series=series,
    )
