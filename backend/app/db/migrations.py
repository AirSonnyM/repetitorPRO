from __future__ import annotations

from datetime import datetime

from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from app.models.entities import (
    Base,
    Lesson,
    LessonStatus,
    ParentProfile,
    StudentProfile,
    StudentSubjectLink,
    StudentTutorLink,
    Subject,
    Topic,
    TutorProfile,
    User,
    UserRole,
)


def migrate_legacy_schema(db: Session, recreate_demo_data: bool = False):
    inspector = inspect(db.bind)
    tables = set(inspector.get_table_names())
    if "subjects" not in tables:
        return False

    subject_columns = {column["name"] for column in inspector.get_columns("subjects")}
    is_legacy_subjects = "tutor_id" not in subject_columns or "category" in subject_columns
    if is_legacy_subjects and recreate_demo_data:
        db.rollback()
        Base.metadata.drop_all(bind=db.bind)
        Base.metadata.create_all(bind=db.bind)
        return True

    if "tutor_id" not in subject_columns:
        db.execute(text("ALTER TABLE subjects ADD COLUMN tutor_id INTEGER"))
        db.commit()

    _ensure_profile_columns(db)
    _migrate_subject_ownership(db)
    _repair_missing_role_profiles(db)
    _backfill_tutor_prices(db)
    _backfill_past_lesson_statuses(db)
    _backfill_student_links(db)
    return False


def _ensure_column(db: Session, table_name: str, column_name: str, ddl: str):
    inspector = inspect(db.bind)
    columns = {column["name"] for column in inspector.get_columns(table_name)}
    if column_name in columns:
        return
    db.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ddl}"))
    db.commit()


def _ensure_profile_columns(db: Session):
    _ensure_column(db, "tutor_profiles", "work_experience", "TEXT")
    _ensure_column(db, "tutor_profiles", "lesson_price", "NUMERIC(10, 2)")
    _ensure_column(db, "tutor_profiles", "lesson_format_preference", "VARCHAR(20)")
    _ensure_column(db, "tutor_profiles", "comment", "TEXT")
    _ensure_column(db, "student_profiles", "comment", "TEXT")
    _ensure_column(db, "parent_profiles", "comment", "TEXT")


def _repair_missing_role_profiles(db: Session):
    users = db.query(User).all()
    changed = False
    for user in users:
        if user.role == UserRole.parent and not db.get(ParentProfile, user.id):
            db.add(ParentProfile(user_id=user.id))
            changed = True
        if user.role == UserRole.student and not db.get(StudentProfile, user.id):
            db.add(StudentProfile(user_id=user.id))
            changed = True
        if user.role == UserRole.tutor and not db.get(TutorProfile, user.id):
            db.add(TutorProfile(user_id=user.id, is_verified=False))
            changed = True
    if changed:
        db.commit()


def _backfill_tutor_prices(db: Session):
    tutors = db.query(TutorProfile).all()
    changed = False
    for tutor in tutors:
        if tutor.lesson_price and float(tutor.lesson_price) > 0:
            continue

        subject_names = {subject.name.lower() for subject in tutor.subjects}
        if any("математ" in name or "информат" in name for name in subject_names):
            tutor.lesson_price = 2200
        elif any("англий" in name for name in subject_names):
            tutor.lesson_price = 1800
        elif any("русск" in name or "литерат" in name for name in subject_names):
            tutor.lesson_price = 1500
        else:
            tutor.lesson_price = 1700
        changed = True

    if changed:
        db.commit()


def _backfill_past_lesson_statuses(db: Session):
    now = datetime.utcnow()
    lessons = (
        db.query(Lesson)
        .filter(Lesson.starts_at < now, Lesson.status.in_([LessonStatus.scheduled, LessonStatus.moved]))
        .all()
    )
    if not lessons:
        return

    for lesson in lessons:
        lesson.status = LessonStatus.completed
    db.commit()


def _backfill_student_links(db: Session):
    lessons = db.query(Lesson).all()
    if not lessons:
        return

    existing_subject_pairs = {
        (int(link.student_user_id), int(link.subject_id))
        for link in db.query(StudentSubjectLink).all()
    }
    existing_tutor_pairs = {
        (int(link.student_user_id), int(link.tutor_user_id))
        for link in db.query(StudentTutorLink).all()
    }

    changed = False
    for lesson in lessons:
        topic = lesson.topic
        if topic:
            subject_pair = (int(lesson.student_id), int(topic.subject_id))
            if subject_pair not in existing_subject_pairs:
                db.add(StudentSubjectLink(student_user_id=lesson.student_id, subject_id=topic.subject_id))
                existing_subject_pairs.add(subject_pair)
                changed = True

        tutor_pair = (int(lesson.student_id), int(lesson.tutor_id))
        if tutor_pair not in existing_tutor_pairs:
            db.add(StudentTutorLink(student_user_id=lesson.student_id, tutor_user_id=lesson.tutor_id))
            existing_tutor_pairs.add(tutor_pair)
            changed = True

    if changed:
        db.commit()


def _migrate_subject_ownership(db: Session):
    tutor_ids = db.scalars(text("SELECT user_id FROM tutor_profiles ORDER BY user_id")).all()
    if not tutor_ids:
        return

    subjects = db.query(Subject).order_by(Subject.id.asc()).all()
    for subject in subjects:
        topic_tutor_ids = sorted({topic.tutor_id for topic in subject.topics})
        if not topic_tutor_ids:
            if subject.tutor_id is None:
                subject.tutor_id = int(tutor_ids[0])
            continue

        primary_tutor_id = topic_tutor_ids[0]
        if subject.tutor_id is None:
            subject.tutor_id = primary_tutor_id

        for extra_tutor_id in topic_tutor_ids[1:]:
            duplicate = (
                db.query(Subject)
                .filter(Subject.id != subject.id, Subject.name == subject.name, Subject.tutor_id == extra_tutor_id)
                .one_or_none()
            )
            if not duplicate:
                duplicate = Subject(name=subject.name, tutor_id=extra_tutor_id)
                db.add(duplicate)
                db.flush()

            (
                db.query(Topic)
                .filter(Topic.subject_id == subject.id, Topic.tutor_id == extra_tutor_id)
                .update({Topic.subject_id: duplicate.id}, synchronize_session=False)
            )

    db.commit()
