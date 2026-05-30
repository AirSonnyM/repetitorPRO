from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.entities import AssignmentStatus, LessonFormat, LessonStatus, PaymentStatus, UserRole


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserBase(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    email: EmailStr
    phone: str | None = None
    role: UserRole
    is_active: bool = True
    education: str | None = None
    experience_years: int | None = None
    is_verified: bool = False
    bio: str | None = None
    grade: str | None = None
    goals: str | None = None
    relationship_label: str | None = None


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    phone: str | None = None
    role: UserRole | None = None
    is_active: bool | None = None
    education: str | None = None
    experience_years: int | None = None
    is_verified: bool | None = None
    bio: str | None = None
    grade: str | None = None
    goals: str | None = None
    relationship_label: str | None = None


class UserRead(ORMModel):
    id: int
    full_name: str
    email: str
    phone: str | None
    role: UserRole
    is_active: bool
    created_at: datetime
    education: str | None = None
    experience_years: int | None = None
    is_verified: bool | None = None
    bio: str | None = None
    grade: str | None = None
    goals: str | None = None
    relationship_label: str | None = None


class SubjectCreate(BaseModel):
    name: str
    category: str | None = None


class SubjectUpdate(BaseModel):
    name: str | None = None
    category: str | None = None


class SubjectRead(ORMModel):
    id: int
    name: str
    category: str | None = None


class TopicCreate(BaseModel):
    tutor_id: int
    subject_id: int
    title: str
    order_number: int | None = None
    description: str | None = None
    materials_count: int = 0
    homework_bank_count: int = 0


class TopicUpdate(BaseModel):
    tutor_id: int | None = None
    subject_id: int | None = None
    title: str | None = None
    order_number: int | None = None
    description: str | None = None
    materials_count: int | None = None
    homework_bank_count: int | None = None


class TopicRead(ORMModel):
    id: int
    tutor_id: int
    subject_id: int
    title: str
    order_number: int | None
    description: str | None
    materials_count: int
    homework_bank_count: int
    tutor_name: str | None = None
    subject_name: str | None = None


class LessonCreate(BaseModel):
    topic_id: int
    tutor_id: int
    student_id: int
    starts_at: datetime
    duration_minutes: int
    format: LessonFormat
    status: LessonStatus
    notes: str | None = None


class LessonUpdate(BaseModel):
    topic_id: int | None = None
    tutor_id: int | None = None
    student_id: int | None = None
    starts_at: datetime | None = None
    duration_minutes: int | None = None
    format: LessonFormat | None = None
    status: LessonStatus | None = None
    notes: str | None = None


class LessonRead(ORMModel):
    id: int
    topic_id: int
    tutor_id: int
    student_id: int
    starts_at: datetime
    duration_minutes: int
    format: LessonFormat
    status: LessonStatus
    notes: str | None
    tutor_name: str | None = None
    student_name: str | None = None
    topic_title: str | None = None


class AssignmentCreate(BaseModel):
    lesson_id: int
    title: str
    description: str
    max_score: float
    due_at: datetime
    status: AssignmentStatus


class AssignmentUpdate(BaseModel):
    lesson_id: int | None = None
    title: str | None = None
    description: str | None = None
    max_score: float | None = None
    due_at: datetime | None = None
    status: AssignmentStatus | None = None


class AssignmentRead(ORMModel):
    id: int
    lesson_id: int
    title: str
    description: str
    max_score: float
    due_at: datetime
    status: AssignmentStatus
    tutor_name: str | None = None
    student_name: str | None = None
    lesson_starts_at: datetime | None = None


class SubmissionCreate(BaseModel):
    assignment_id: int
    submitted_at: datetime | None = None
    answer_text: str | None = None
    file_url: str | None = None
    score: float | None = None
    teacher_comment: str | None = None
    checked_at: datetime | None = None


class SubmissionUpdate(BaseModel):
    submitted_at: datetime | None = None
    answer_text: str | None = None
    file_url: str | None = None
    score: float | None = None
    teacher_comment: str | None = None
    checked_at: datetime | None = None


class SubmissionRead(ORMModel):
    id: int
    assignment_id: int
    submitted_at: datetime | None
    answer_text: str | None
    file_url: str | None
    score: float | None
    teacher_comment: str | None
    checked_at: datetime | None
    assignment_title: str | None = None
    student_name: str | None = None
    tutor_name: str | None = None
    lesson_starts_at: datetime | None = None


class PaymentCreate(BaseModel):
    lesson_id: int
    amount: float
    platform_fee: float
    tutor_payout: float
    status: PaymentStatus
    transaction_code: str
    paid_at: datetime | None = None


class PaymentUpdate(BaseModel):
    lesson_id: int | None = None
    amount: float | None = None
    platform_fee: float | None = None
    tutor_payout: float | None = None
    status: PaymentStatus | None = None
    transaction_code: str | None = None
    paid_at: datetime | None = None


class PaymentRead(ORMModel):
    id: int
    lesson_id: int
    amount: float
    platform_fee: float
    tutor_payout: float
    status: PaymentStatus
    transaction_code: str
    paid_at: datetime | None
    tutor_name: str | None = None
    student_name: str | None = None
    lesson_starts_at: datetime | None = None


class DashboardStats(ORMModel):
    users_total: int
    tutors_total: int
    students_total: int
    active_lessons: int
    assignments_open: int
    payments_pending: int
    revenue_total: float
    payout_total: float
