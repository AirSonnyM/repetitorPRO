from __future__ import annotations

from datetime import datetime, timedelta
from random import choice, randint

from faker import Faker
from sqlalchemy.orm import Session

from app.models.entities import (
    Assignment,
    AssignmentStatus,
    Lesson,
    LessonFormat,
    LessonStatus,
    Payment,
    PaymentStatus,
    StudentProfile,
    Subject,
    Submission,
    Topic,
    TutorProfile,
    User,
    UserRole,
)


faker = Faker("ru_RU")


def seed_database(db: Session):
    if db.query(User).count() > 0:
        return

    admins: list[User] = []
    tutors: list[User] = []
    students: list[User] = []
    parents: list[User] = []

    admin = User(full_name="Софья Мамченко", email="admin@tutorpro.local", phone="+79990000001", role=UserRole.admin, is_active=True)
    admins.append(admin)
    db.add(admin)

    for i in range(6):
        user = User(
            full_name=faker.name(),
            email=f"tutor{i+1}@tutorpro.local",
            phone=faker.phone_number(),
            role=UserRole.tutor,
            is_active=True,
        )
        user.tutor_profile = TutorProfile(
            education=choice(["МГУ, математика", "МФТИ, физика", "СПбГУ, филология", "ВШЭ, информатика"]),
            experience_years=randint(2, 18),
            is_verified=choice([True, True, True, False]),
            bio=faker.text(max_nb_chars=180),
        )
        tutors.append(user)
        db.add(user)

    for i in range(12):
        student = User(
            full_name=faker.name(),
            email=f"student{i+1}@tutorpro.local",
            phone=faker.phone_number(),
            role=UserRole.student,
            is_active=True,
        )
        student.tutor_profile = None
        student.student_profile = StudentProfile(grade=choice(["6", "7", "8", "9", "10", "11"]), goals=faker.sentence(nb_words=6))
        students.append(student)
        db.add(student)

    for i in range(5):
        parent = User(
            full_name=faker.name(),
            email=f"parent{i+1}@tutorpro.local",
            phone=faker.phone_number(),
            role=UserRole.parent,
            is_active=True,
        )
        parents.append(parent)
        db.add(parent)

    db.flush()

    subjects = []
    for name, category in [
        ("Математика", "ЕГЭ и ОГЭ"),
        ("Информатика", "Программирование"),
        ("Английский язык", "Школьная программа"),
        ("Физика", "ЕГЭ"),
        ("Русский язык", "Подготовка к экзаменам"),
    ]:
        subj = Subject(name=name, category=category)
        subjects.append(subj)
        db.add(subj)
    db.flush()

    topics = []
    for idx, tutor in enumerate(tutors):
        for seq in range(2):
            subj = subjects[(idx + seq) % len(subjects)]
            topic = Topic(
                tutor_id=tutor.id,
                subject_id=subj.id,
                title=f"{subj.name}: {choice(['Базовый блок', 'Практика задач', 'Подготовка к контрольной', 'Интенсив'])}",
                order_number=seq + 1,
                description=faker.text(max_nb_chars=140),
                materials_count=randint(3, 15),
                homework_bank_count=randint(2, 8),
            )
            topics.append(topic)
            db.add(topic)
    db.flush()

    lessons = []
    now = datetime.utcnow()
    for i in range(24):
        topic = choice(topics)
        tutor_id = topic.tutor_id
        student = choice(students)
        status = choice([LessonStatus.scheduled, LessonStatus.completed, LessonStatus.completed, LessonStatus.moved, LessonStatus.canceled])
        lesson = Lesson(
            topic_id=topic.id,
            tutor_id=tutor_id,
            student_id=student.id,
            starts_at=now + timedelta(days=randint(-12, 12), hours=randint(8, 20)),
            duration_minutes=choice([45, 60, 90]),
            format=choice([LessonFormat.online, LessonFormat.offline]),
            status=status,
            notes=faker.sentence(nb_words=8),
        )
        lessons.append(lesson)
        db.add(lesson)
    db.flush()

    assignments = []
    for lesson in lessons[:20]:
        assignment = Assignment(
            lesson_id=lesson.id,
            title=choice(["Домашняя работа", "Практический блок", "Подборка задач", "Письменное задание"]),
            description=faker.text(max_nb_chars=220),
            max_score=choice([5, 10, 20, 100]),
            due_at=lesson.starts_at + timedelta(days=choice([2, 3, 5, 7])),
            status=choice([AssignmentStatus.assigned, AssignmentStatus.in_review, AssignmentStatus.checked, AssignmentStatus.overdue]),
        )
        assignments.append(assignment)
        db.add(assignment)
    db.flush()

    for assignment in assignments[:16]:
        submission = Submission(
            assignment_id=assignment.id,
            submitted_at=assignment.due_at - timedelta(hours=randint(2, 36)),
            answer_text=faker.text(max_nb_chars=180),
            file_url=f"https://files.local/submissions/{assignment.id}.pdf",
            score=randint(3, int(assignment.max_score)),
            teacher_comment=faker.sentence(nb_words=10),
            checked_at=assignment.due_at - timedelta(hours=randint(1, 12)),
        )
        db.add(submission)

    for lesson in lessons[:22]:
        amount = choice([1200, 1500, 1800, 2200, 2500])
        fee = round(amount * 0.15, 2)
        payment = Payment(
            lesson_id=lesson.id,
            amount=amount,
            platform_fee=fee,
            tutor_payout=round(amount - fee, 2),
            status=choice([PaymentStatus.pending, PaymentStatus.paid, PaymentStatus.paid, PaymentStatus.failed]),
            transaction_code=f"TX-{lesson.id:04d}-{randint(1000, 9999)}",
            paid_at=lesson.starts_at if lesson.status == LessonStatus.completed else None,
        )
        db.add(payment)

    db.commit()
