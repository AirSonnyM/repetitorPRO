from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.entities import AssignmentStatus, LessonFormat, LessonStatus, PaymentStatus, UserRole


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserBase(BaseModel):
    full_name: str = Field(min_length=3, max_length=160)
    email: str = Field(min_length=3, max_length=160)
    phone: str | None = None
    role: UserRole
    is_active: bool = True
    education: str | None = None
    experience_years: int | None = None
    is_verified: bool = False
    bio: str | None = None
    work_experience: str | None = None
    lesson_price: float | None = None
    lesson_format_preference: LessonFormat | None = None
    grade: str | None = None
    goals: str | None = None
    relationship_label: str | None = None
    comment: str | None = None
    subject_ids: list[int] = Field(default_factory=list)
    subject_names: list[str] = Field(default_factory=list)
    tutor_ids: list[int] = Field(default_factory=list)
    parent_ids: list[int] = Field(default_factory=list)
    child_ids: list[int] = Field(default_factory=list)


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    role: UserRole | None = None
    is_active: bool | None = None
    education: str | None = None
    experience_years: int | None = None
    is_verified: bool | None = None
    bio: str | None = None
    work_experience: str | None = None
    lesson_price: float | None = None
    lesson_format_preference: LessonFormat | None = None
    grade: str | None = None
    goals: str | None = None
    relationship_label: str | None = None
    comment: str | None = None
    subject_ids: list[int] | None = None
    subject_names: list[str] | None = None
    tutor_ids: list[int] | None = None
    parent_ids: list[int] | None = None
    child_ids: list[int] | None = None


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
    work_experience: str | None = None
    lesson_price: float | None = None
    lesson_format_preference: LessonFormat | None = None
    grade: str | None = None
    goals: str | None = None
    relationship_label: str | None = None
    comment: str | None = None
    subject_ids: list[int] = Field(default_factory=list)
    subject_names: list[str] = Field(default_factory=list)
    tutor_ids: list[int] = Field(default_factory=list)
    tutor_names: list[str] = Field(default_factory=list)
    parent_ids: list[int] = Field(default_factory=list)
    parent_names: list[str] = Field(default_factory=list)
    child_ids: list[int] = Field(default_factory=list)
    child_names: list[str] = Field(default_factory=list)


class SubjectCreate(BaseModel):
    name: str
    tutor_id: int


class SubjectUpdate(BaseModel):
    name: str | None = None
    tutor_id: int | None = None


class SubjectRead(ORMModel):
    id: int
    name: str
    tutor_id: int
    tutor_name: str | None = None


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


class AnalyticsSeriesPoint(ORMModel):
    date: str
    payments_amount: float
    platform_fee: float
    tutor_payout: float
    paid_payments: int
    new_users: int


class AnalyticsOverview(ORMModel):
    period_start: datetime | None
    period_end: datetime | None
    total_payments_amount: float
    total_platform_fee: float
    total_tutor_payout: float
    paid_payments_count: int
    pending_payments_count: int
    failed_payments_count: int
    refunded_payments_count: int
    average_paid_check: float
    new_users_total: int
    new_tutors_total: int
    new_students_total: int
    lessons_total: int
    completed_lessons_total: int
    series: list[AnalyticsSeriesPoint]
