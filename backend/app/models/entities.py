from __future__ import annotations

import enum
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, Float, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class UserRole(str, enum.Enum):
    tutor = "tutor"
    student = "student"
    parent = "parent"
    admin = "admin"


class LessonFormat(str, enum.Enum):
    online = "online"
    offline = "offline"


class LessonStatus(str, enum.Enum):
    scheduled = "scheduled"
    completed = "completed"
    canceled = "canceled"
    moved = "moved"


class AssignmentStatus(str, enum.Enum):
    assigned = "assigned"
    in_review = "in_review"
    checked = "checked"
    overdue = "overdue"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, nullable=False, index=True)
    phone: Mapped[str | None] = mapped_column(String(40))
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    tutor_profile: Mapped["TutorProfile | None"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    student_profile: Mapped["StudentProfile | None"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    parent_profile: Mapped["ParentProfile | None"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class TutorProfile(Base):
    __tablename__ = "tutor_profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    education: Mapped[str | None] = mapped_column(Text)
    experience_years: Mapped[int | None] = mapped_column(Integer)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    bio: Mapped[str | None] = mapped_column(Text)
    work_experience: Mapped[str | None] = mapped_column(Text)
    lesson_price: Mapped[float | None] = mapped_column(Numeric(10, 2))
    lesson_format_preference: Mapped[LessonFormat | None] = mapped_column(Enum(LessonFormat))
    comment: Mapped[str | None] = mapped_column(Text)

    user: Mapped[User] = relationship(back_populates="tutor_profile")
    subjects: Mapped[list["Subject"]] = relationship(back_populates="tutor")
    topics: Mapped[list["Topic"]] = relationship(back_populates="tutor")
    lessons: Mapped[list["Lesson"]] = relationship(back_populates="tutor")
    student_links: Mapped[list["StudentTutorLink"]] = relationship(back_populates="tutor", cascade="all, delete-orphan")


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    grade: Mapped[str | None] = mapped_column(String(20))
    goals: Mapped[str | None] = mapped_column(Text)
    comment: Mapped[str | None] = mapped_column(Text)

    user: Mapped[User] = relationship(back_populates="student_profile")
    parent_links: Mapped[list["ParentStudentLink"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    subject_links: Mapped[list["StudentSubjectLink"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    tutor_links: Mapped[list["StudentTutorLink"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    lessons: Mapped[list["Lesson"]] = relationship(back_populates="student")


class ParentProfile(Base):
    __tablename__ = "parent_profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    relationship_label: Mapped[str | None] = mapped_column(String(60))
    comment: Mapped[str | None] = mapped_column(Text)

    user: Mapped[User] = relationship(back_populates="parent_profile")
    student_links: Mapped[list["ParentStudentLink"]] = relationship(back_populates="parent", cascade="all, delete-orphan")


class ParentStudentLink(Base):
    __tablename__ = "parent_student_links"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    parent_user_id: Mapped[int] = mapped_column(ForeignKey("parent_profiles.user_id", ondelete="CASCADE"), index=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id", ondelete="CASCADE"), index=True)
    relationship_label: Mapped[str | None] = mapped_column(String(60))

    parent: Mapped[ParentProfile] = relationship(back_populates="student_links")
    student: Mapped[StudentProfile] = relationship(back_populates="parent_links")


class StudentSubjectLink(Base):
    __tablename__ = "student_subject_links"
    __table_args__ = (UniqueConstraint("student_user_id", "subject_id", name="uq_student_subject"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id", ondelete="CASCADE"), index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), index=True)

    student: Mapped[StudentProfile] = relationship(back_populates="subject_links")
    subject: Mapped["Subject"] = relationship()


class StudentTutorLink(Base):
    __tablename__ = "student_tutor_links"
    __table_args__ = (UniqueConstraint("student_user_id", "tutor_user_id", name="uq_student_tutor"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_user_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id", ondelete="CASCADE"), index=True)
    tutor_user_id: Mapped[int] = mapped_column(ForeignKey("tutor_profiles.user_id", ondelete="CASCADE"), index=True)

    student: Mapped[StudentProfile] = relationship(back_populates="tutor_links")
    tutor: Mapped["TutorProfile"] = relationship(back_populates="student_links")


class Subject(Base):
    __tablename__ = "subjects"
    __table_args__ = (UniqueConstraint("name", "tutor_id", name="uq_subject_name_tutor"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    tutor_id: Mapped[int] = mapped_column(ForeignKey("tutor_profiles.user_id"), nullable=False, index=True)

    tutor: Mapped[TutorProfile] = relationship(back_populates="subjects")
    topics: Mapped[list["Topic"]] = relationship(back_populates="subject")


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tutor_id: Mapped[int] = mapped_column(ForeignKey("tutor_profiles.user_id"), nullable=False, index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    order_number: Mapped[int | None] = mapped_column(Integer)
    description: Mapped[str | None] = mapped_column(Text)
    materials_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    homework_bank_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    tutor: Mapped[TutorProfile] = relationship(back_populates="topics")
    subject: Mapped[Subject] = relationship(back_populates="topics")
    lessons: Mapped[list["Lesson"]] = relationship(back_populates="topic")


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id"), nullable=False, index=True)
    tutor_id: Mapped[int] = mapped_column(ForeignKey("tutor_profiles.user_id"), nullable=False, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id"), nullable=False, index=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    format: Mapped[LessonFormat] = mapped_column(Enum(LessonFormat), nullable=False)
    status: Mapped[LessonStatus] = mapped_column(Enum(LessonStatus), nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(Text)

    topic: Mapped[Topic] = relationship(back_populates="lessons")
    tutor: Mapped[TutorProfile] = relationship(back_populates="lessons")
    student: Mapped[StudentProfile] = relationship(back_populates="lessons")
    assignments: Mapped[list["Assignment"]] = relationship(back_populates="lesson", cascade="all, delete-orphan")
    payment: Mapped["Payment | None"] = relationship(back_populates="lesson", uselist=False, cascade="all, delete-orphan")


class Assignment(Base):
    __tablename__ = "assignments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    max_score: Mapped[float] = mapped_column(Float, nullable=False)
    due_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    status: Mapped[AssignmentStatus] = mapped_column(Enum(AssignmentStatus), nullable=False, index=True)

    lesson: Mapped[Lesson] = relationship(back_populates="assignments")
    submissions: Mapped[list["Submission"]] = relationship(back_populates="assignment", cascade="all, delete-orphan")


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    assignment_id: Mapped[int] = mapped_column(ForeignKey("assignments.id"), nullable=False, index=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime)
    answer_text: Mapped[str | None] = mapped_column(Text)
    file_url: Mapped[str | None] = mapped_column(String(255))
    score: Mapped[float | None] = mapped_column(Float)
    teacher_comment: Mapped[str | None] = mapped_column(Text)
    checked_at: Mapped[datetime | None] = mapped_column(DateTime)

    assignment: Mapped[Assignment] = relationship(back_populates="submissions")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id"), nullable=False, unique=True, index=True)
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    platform_fee: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    tutor_payout: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus), nullable=False, index=True)
    transaction_code: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime)

    lesson: Mapped[Lesson] = relationship(back_populates="payment")
