import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowDownAZ,
  ArrowDownUp,
  ArrowUpAZ,
  BookOpen,
  CalendarClock,
  CreditCard,
  Eye,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  Home,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react'

import { api } from './api'
import './index.css'
import type {
  AssignmentRecord,
  AssignmentStatus,
  DashboardStats,
  LessonRecord,
  LessonStatus,
  PaymentRecord,
  PaymentStatus,
  SubjectRecord,
  SubmissionRecord,
  TopicRecord,
  UserRecord,
  UserRole,
} from './types'

type SectionKey = 'dashboard' | 'users' | 'subjects' | 'topics' | 'lessons' | 'assignments' | 'submissions' | 'payments'
type TableKey = 'students' | 'tutors' | 'parents' | 'admins' | 'subjects' | 'topics' | 'lessons' | 'assignments' | 'submissions' | 'payments'
type SortDirection = 'asc' | 'desc'
type SortState = { key: string; direction: SortDirection } | null
type Option = { value: string | number; label: string }
type RowRecord = Record<string, unknown>
type MessageState = { tone: 'success' | 'error'; text: string } | null

type FieldConfig = {
  key: string
  label: string
  type: 'text' | 'email' | 'number' | 'textarea' | 'select' | 'datetime-local' | 'date' | 'checkbox' | 'multiselect'
  required?: boolean
  options?: Option[]
  placeholder?: string
}

type FilterConfig = {
  key: string
  label: string
  type: 'select' | 'datetime-local'
  options?: Option[]
}

type ColumnConfig = {
  key: string
  label: string
  render?: (row: RowRecord) => ReactNode
  sortValue?: (row: RowRecord) => string | number | null | undefined
}

type ResourceConfig = {
  key: TableKey
  title: string
  subtitle: string
  resource: 'users' | 'subjects' | 'topics' | 'lessons' | 'assignments' | 'submissions' | 'payments'
  columns: ColumnConfig[]
  fields: FieldConfig[]
  defaultValues: RowRecord
  searchPlaceholder: string
  filters?: FilterConfig[]
}

const MAX_PAGE_SIZE = 100
const DEFAULT_SUBJECT_CATALOG = [
  'Математика',
  'Информатика',
  'Физика',
  'Русский язык',
  'Литература',
  'История',
  'Обществознание',
  'Английский язык',
  'Немецкий язык',
  'Французский язык',
  'Испанский язык',
]

const roleOptions: Option[] = [
  { value: 'tutor', label: 'Репетитор' },
  { value: 'student', label: 'Ученик' },
  { value: 'parent', label: 'Родитель' },
  { value: 'admin', label: 'Администратор' },
]

const lessonStatusOptions: Option[] = [
  { value: 'scheduled', label: 'Запланирован' },
  { value: 'completed', label: 'Проведён' },
  { value: 'canceled', label: 'Отменён' },
  { value: 'moved', label: 'Перенесён' },
]

const assignmentStatusOptions: Option[] = [
  { value: 'assigned', label: 'Назначено' },
  { value: 'in_review', label: 'На проверке' },
  { value: 'checked', label: 'Проверено' },
  { value: 'overdue', label: 'Просрочено' },
]

const assignmentTypeOptions: Option[] = [
  { value: 'Домашняя работа', label: 'Домашняя работа' },
  { value: 'Устный зачёт', label: 'Устный зачёт' },
  { value: 'Мини-экзамен', label: 'Мини-экзамен' },
  { value: 'Интерактив', label: 'Интерактив' },
  { value: 'Тест', label: 'Тест' },
]

const paymentStatusOptions: Option[] = [
  { value: 'pending', label: 'Ожидает оплаты' },
  { value: 'paid', label: 'Оплачен' },
  { value: 'failed', label: 'Ошибка' },
  { value: 'refunded', label: 'Возврат' },
]

const lessonFormatOptions: Option[] = [
  { value: 'online', label: 'Онлайн' },
  { value: 'offline', label: 'Очно' },
]

const roleLabels = Object.fromEntries(roleOptions.map((option) => [String(option.value), option.label])) as Record<string, string>
const lessonStatusLabels = Object.fromEntries(lessonStatusOptions.map((option) => [String(option.value), option.label])) as Record<string, string>
const assignmentStatusLabels = Object.fromEntries(assignmentStatusOptions.map((option) => [String(option.value), option.label])) as Record<string, string>
const paymentStatusLabels = Object.fromEntries(paymentStatusOptions.map((option) => [String(option.value), option.label])) as Record<string, string>
const lessonFormatLabels = Object.fromEntries(lessonFormatOptions.map((option) => [String(option.value), option.label])) as Record<string, string>

const navigation = [
  { key: 'dashboard', label: 'Главная', icon: Home },
  { key: 'users', label: 'Пользователи', icon: Users },
  { key: 'subjects', label: 'Предметы', icon: BookOpen },
  { key: 'topics', label: 'Темы', icon: GraduationCap },
  { key: 'lessons', label: 'Занятия', icon: CalendarClock },
  { key: 'assignments', label: 'Задания', icon: FileSpreadsheet },
  { key: 'submissions', label: 'Оценки', icon: Send },
  { key: 'payments', label: 'Оплата', icon: CreditCard },
] as const

const formatDate = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

const formatMoney = (value?: number | null) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(value ?? 0)

const formatNumber = (value?: number | null) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value ?? 0)

const formatShortDate = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit' }).format(new Date(value)) : '—'

const toDateInputValue = (value: Date) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const toDateTimeLocal = (value: string) => {
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60_000)
  return local.toISOString().slice(0, 16)
}

const fromDateTimeLocal = (value: unknown) => (typeof value === 'string' && value ? new Date(value).toISOString() : null)
const badgeClass = (tone: 'green' | 'yellow' | 'red' | 'blue' | 'gray') => `badge badge--${tone}`
const isDateKey = (key: string) => key.endsWith('_at') || key === 'starts_at' || key.endsWith('_date')

const toComparableValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  if (Array.isArray(value)) return value.join(', ').toLocaleLowerCase('ru-RU')
  if (typeof value === 'string') {
    const dateValue = Date.parse(value)
    if (!Number.isNaN(dateValue) && value.includes('T')) return dateValue
    const numericValue = Number(value)
    if (!Number.isNaN(numericValue) && value.trim() !== '') return numericValue
    return value.toLocaleLowerCase('ru-RU')
  }
  return String(value).toLocaleLowerCase('ru-RU')
}

function App() {
  const [section, setSection] = useState<SectionKey>('dashboard')
  const [userView, setUserView] = useState<'students' | 'tutors' | 'parents' | 'admins'>('students')
  const [paymentsView, setPaymentsView] = useState<'table' | 'add' | 'reports' | 'debts' | 'income'>('table')
  const [subjectsView, setSubjectsView] = useState<'table' | 'reports'>('table')
  const [lessonsView, setLessonsView] = useState<'table' | 'reports'>('table')
  const [submissionsView, setSubmissionsView] = useState<'table' | 'reports'>('table')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<MessageState>(null)

  const [users, setUsers] = useState<UserRecord[]>([])
  const [subjects, setSubjects] = useState<SubjectRecord[]>([])
  const [topics, setTopics] = useState<TopicRecord[]>([])
  const [lessons, setLessons] = useState<LessonRecord[]>([])
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([])
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [, setLegacyDashboard] = useState<DashboardStats | null>(null)

  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [sortState, setSortState] = useState<SortState>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [formState, setFormState] = useState<RowRecord>({})
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [isFiltersOpen, setIsFiltersOpen] = useState(false)
  const [detailsRow, setDetailsRow] = useState<RowRecord | null>(null)
  const [deleteRow, setDeleteRow] = useState<RowRecord | null>(null)

  const [reportPeriodStart, setReportPeriodStart] = useState<string>(toDateInputValue(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
  const [reportPeriodEnd, setReportPeriodEnd] = useState<string>(toDateInputValue(new Date()))
  const [lessonsReportStart, setLessonsReportStart] = useState<string>(toDateInputValue(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
  const [lessonsReportEnd, setLessonsReportEnd] = useState<string>(toDateInputValue(new Date()))
  const [selectedStudentReportId, setSelectedStudentReportId] = useState<string>('')
  const [selectedTutorReportId, setSelectedTutorReportId] = useState<string>('')
  const [selectedSubjectReport, setSelectedSubjectReport] = useState<string>('')
  const [teacherIncomeSort, setTeacherIncomeSort] = useState<'desc' | 'asc'>('desc')

  const userLookup = useMemo(() => new Map(users.map((user) => [user.id, user])), [users])
  const subjectLookup = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects])
  const topicLookup = useMemo(() => new Map(topics.map((topic) => [topic.id, topic])), [topics])
  const lessonLookup = useMemo(() => new Map(lessons.map((lesson) => [lesson.id, lesson])), [lessons])
  const assignmentLookup = useMemo(() => new Map(assignments.map((assignment) => [assignment.id, assignment])), [assignments])
  const paymentByLessonId = useMemo(() => new Map(payments.map((payment) => [payment.lesson_id, payment])), [payments])

  const students = useMemo(() => users.filter((user) => user.role === 'student'), [users])
  const tutors = useMemo(() => users.filter((user) => user.role === 'tutor'), [users])
  const parents = useMemo(() => users.filter((user) => user.role === 'parent'), [users])
  const admins = useMemo(() => users.filter((user) => user.role === 'admin'), [users])

  const tutorOptions = useMemo<Option[]>(() => tutors.map((user) => ({ value: user.id, label: user.full_name })), [tutors])
  const studentOptions = useMemo<Option[]>(() => students.map((user) => ({ value: user.id, label: user.full_name })), [students])
  const parentOptions = useMemo<Option[]>(() => parents.map((user) => ({ value: user.id, label: user.full_name })), [parents])
  const subjectOptions = useMemo<Option[]>(() => subjects.map((subject) => ({ value: subject.id, label: `${subject.name} · ${subject.tutor_name ?? 'репетитор'}` })), [subjects])
  const subjectNameOptions = useMemo<Option[]>(
    () => [...new Set([...DEFAULT_SUBJECT_CATALOG, ...subjects.map((subject) => subject.name)])].sort((left, right) => left.localeCompare(right, 'ru')).map((value) => ({ value, label: value })),
    [subjects],
  )
  const topicOptions = useMemo<Option[]>(() => topics.map((topic) => ({ value: topic.id, label: `${topic.subject_name ?? 'Предмет'} · ${topic.title}` })), [topics])
  const lessonOptions = useMemo<Option[]>(
    () =>
      lessons.map((lesson) => ({
        value: lesson.id,
        label: `${lesson.student_name ?? 'ученик'} · ${lesson.topic_title ?? 'урок'} · ${formatDate(lesson.starts_at)}`,
      })),
    [lessons],
  )
  const assignmentOptions = useMemo<Option[]>(
    () => assignments.map((assignment) => ({ value: assignment.id, label: `${assignment.title} · ${assignment.student_name ?? 'ученик'}` })),
    [assignments],
  )

  const selectedTutorId = Number(formState.tutor_id ?? 0)
  const topicOptionsForTutor = useMemo<Option[]>(
    () =>
      topics
        .filter((topic) => !selectedTutorId || topic.tutor_id === selectedTutorId)
        .map((topic) => ({ value: topic.id, label: `${topic.subject_name ?? 'Предмет'} · ${topic.title}` })),
    [selectedTutorId, topics],
  )
  const subjectOptionsForTutor = useMemo<Option[]>(
    () =>
      subjects
        .filter((subject) => !selectedTutorId || subject.tutor_id === selectedTutorId)
        .map((subject) => ({ value: subject.id, label: subject.name })),
    [selectedTutorId, subjects],
  )
  const selectedPaymentSubjectId = Number(formState.subject_id ?? 0)
  const selectedPaymentTopicId = Number(formState.topic_id ?? 0)
  const selectedPaymentDate = typeof formState.lesson_date === 'string' ? formState.lesson_date : ''
  const selectedPaymentLessonId = Number(formState.lesson_id ?? 0)
  const paymentTopicOptions = useMemo<Option[]>(
    () =>
      topics
        .filter((topic) => !selectedTutorId || topic.tutor_id === selectedTutorId)
        .filter((topic) => !selectedPaymentSubjectId || topic.subject_id === selectedPaymentSubjectId)
        .map((topic) => ({ value: topic.id, label: `${topic.subject_name ?? 'Предмет'} · ${topic.title}` })),
    [selectedPaymentSubjectId, selectedTutorId, topics],
  )
  const paymentLessonOptions = useMemo<Option[]>(
    () =>
      lessons
        .filter((lesson) => !selectedTutorId || lesson.tutor_id === selectedTutorId)
        .filter((lesson) => !selectedPaymentTopicId || lesson.topic_id === selectedPaymentTopicId)
        .filter((lesson) => !selectedPaymentDate || lesson.starts_at.slice(0, 10) === selectedPaymentDate)
        .map((lesson) => ({
          value: lesson.id,
          label: `${lesson.student_name ?? 'Ученик'} · ${formatDate(lesson.starts_at)}`,
        })),
    [lessons, selectedPaymentDate, selectedPaymentTopicId, selectedTutorId],
  )
  const selectedPaymentLesson = useMemo(
    () => lessons.find((lesson) => lesson.id === selectedPaymentLessonId) ?? null,
    [lessons, selectedPaymentLessonId],
  )
  const selectedPaymentTutor = useMemo(
    () => users.find((user) => user.id === selectedTutorId) ?? null,
    [selectedTutorId, users],
  )
  const paymentPreview = useMemo(() => {
    const amount = Number(formState.amount ?? 0)
    const platformFee = Math.round(amount * 0.15 * 100) / 100
    const tutorPayout = Math.round((amount - platformFee) * 100) / 100
    const transactionCode = String(formState.transaction_code || `TX-AUTO`)
    return { amount, platformFee, tutorPayout, transactionCode }
  }, [formState.amount, formState.transaction_code])

  const currentMonthStart = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  }, [])

  const currentResourceKey = useMemo<TableKey | null>(() => {
    if (section === 'dashboard') return null
    if (section === 'users') return userView
    if (section === 'subjects' && subjectsView === 'reports') return null
    if (section === 'lessons' && lessonsView === 'reports') return null
    if (section === 'submissions' && submissionsView === 'reports') return null
    if (section === 'payments' && paymentsView !== 'table') return paymentsView === 'add' ? 'payments' : null
    if (section === 'subjects') return 'subjects'
    if (section === 'topics') return 'topics'
    if (section === 'lessons') return 'lessons'
    if (section === 'assignments') return 'assignments'
    if (section === 'submissions') return 'submissions'
    if (section === 'payments') return 'payments'
    return null
  }, [lessonsView, paymentsView, section, subjectsView, submissionsView, userView])

  const resourceConfigs = useMemo<Record<TableKey, ResourceConfig>>(() => ({
    students: {
      key: 'students',
      title: 'Ученики',
      subtitle: 'Карточки учеников, предметы, преподаватели, родители и задолженности.',
      resource: 'users',
      searchPlaceholder: 'Поиск по ФИО, email или телефону',
      filters: [
        { key: 'active', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, { value: 'true', label: 'Активные' }, { value: 'false', label: 'Неактивные' }] },
      ],
      defaultValues: {
        full_name: '',
        email: '',
        phone: '',
        role: 'student',
        is_active: true,
        grade: '',
        subject_ids: [],
        tutor_ids: [],
        parent_ids: [],
        comment: '',
      },
      fields: [
        { key: 'full_name', label: 'ФИО', type: 'text', required: true },
        { key: 'grade', label: 'Класс', type: 'text', required: true },
        { key: 'subject_ids', label: 'Предметы', type: 'multiselect', required: true, options: subjectOptions },
        { key: 'tutor_ids', label: 'Преподаватели', type: 'multiselect', required: true, options: tutorOptions },
        { key: 'parent_ids', label: 'Родители', type: 'multiselect', options: parentOptions },
        { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'phone', label: 'Телефон', type: 'text' },
        { key: 'is_active', label: 'Активный статус', type: 'checkbox' },
        { key: 'comment', label: 'Комментарий', type: 'textarea' },
      ],
      columns: [
        { key: 'full_name', label: 'Ученик' },
        { key: 'grade', label: 'Класс' },
        { key: 'subject_names', label: 'Предметы', render: (row) => joinList(row.subject_names) },
        { key: 'tutor_names', label: 'Преподаватели', render: (row) => joinList(row.tutor_names) },
        { key: 'parent_names', label: 'Родители', render: (row) => joinList(row.parent_names) },
        { key: 'is_active', label: 'Статус', render: (row) => <span className={badgeClass(row.is_active ? 'green' : 'gray')}>{row.is_active ? 'Активен' : 'Неактивен'}</span> },
      ],
    },
    tutors: {
      key: 'tutors',
      title: 'Репетиторы',
      subtitle: 'Стаж, образование, стоимость занятия и прикреплённые предметы.',
      resource: 'users',
      searchPlaceholder: 'Поиск по ФИО, email или телефону',
      filters: [
        { key: 'active', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, { value: 'true', label: 'Активные' }, { value: 'false', label: 'Неактивные' }] },
      ],
      defaultValues: {
        full_name: '',
        email: '',
        phone: '',
        role: 'tutor',
        is_active: true,
        subject_names: [],
        experience_years: 0,
        education: '',
        work_experience: '',
        lesson_price: 0,
        lesson_format_preference: 'online',
        bio: '',
        comment: '',
        is_verified: true,
      },
      fields: [
        { key: 'full_name', label: 'ФИО', type: 'text', required: true },
        { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'phone', label: 'Телефон', type: 'text' },
        { key: 'subject_names', label: 'Предметы', type: 'multiselect', required: true, options: subjectNameOptions },
        { key: 'experience_years', label: 'Стаж (лет)', type: 'number', required: true },
        { key: 'education', label: 'Образование', type: 'textarea' },
        { key: 'work_experience', label: 'Опыт работы', type: 'textarea' },
        { key: 'lesson_price', label: 'Стоимость занятия', type: 'number', required: true },
        { key: 'lesson_format_preference', label: 'Формат занятий', type: 'select', options: lessonFormatOptions },
        { key: 'bio', label: 'Описание', type: 'textarea' },
        { key: 'comment', label: 'Комментарий', type: 'textarea' },
        { key: 'is_verified', label: 'Верифицирован', type: 'checkbox' },
        { key: 'is_active', label: 'Активный статус', type: 'checkbox' },
      ],
      columns: [
        { key: 'full_name', label: 'Репетитор' },
        { key: 'subject_names', label: 'Предметы', render: (row) => joinList(row.subject_names) },
        { key: 'experience_years', label: 'Стаж' },
        { key: 'lesson_price', label: 'Стоимость', render: (row) => formatMoney(Number(row.lesson_price ?? 0)), sortValue: (row) => Number(row.lesson_price ?? 0) },
        { key: 'lesson_format_preference', label: 'Формат', render: (row) => lessonFormatLabels[String(row.lesson_format_preference ?? '')] ?? '—' },
        { key: 'is_active', label: 'Статус', render: (row) => <span className={badgeClass(row.is_active ? 'green' : 'gray')}>{row.is_active ? 'Активен' : 'Неактивен'}</span> },
      ],
    },
    parents: {
      key: 'parents',
      title: 'Родители',
      subtitle: 'Отдельные карточки родителей и связи с детьми.',
      resource: 'users',
      searchPlaceholder: 'Поиск по ФИО, email или телефону',
      filters: [
        { key: 'active', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, { value: 'true', label: 'Активные' }, { value: 'false', label: 'Неактивные' }] },
      ],
      defaultValues: {
        full_name: '',
        email: '',
        phone: '',
        role: 'parent',
        is_active: true,
        relationship_label: 'Родитель',
        child_ids: [],
        comment: '',
      },
      fields: [
        { key: 'full_name', label: 'ФИО', type: 'text', required: true },
        { key: 'phone', label: 'Телефон', type: 'text', required: true },
        { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'relationship_label', label: 'Связь с ребёнком', type: 'text' },
        { key: 'child_ids', label: 'Ребёнок / дети', type: 'multiselect', options: studentOptions },
        { key: 'comment', label: 'Комментарий', type: 'textarea' },
        { key: 'is_active', label: 'Активный статус', type: 'checkbox' },
      ],
      columns: [
        { key: 'full_name', label: 'Родитель' },
        { key: 'phone', label: 'Телефон' },
        { key: 'email', label: 'Email' },
        { key: 'child_names', label: 'Дети', render: (row) => joinList(row.child_names) },
        { key: 'is_active', label: 'Статус', render: (row) => <span className={badgeClass(row.is_active ? 'green' : 'gray')}>{row.is_active ? 'Активен' : 'Неактивен'}</span> },
      ],
    },
    admins: {
      key: 'admins',
      title: 'Администраторы',
      subtitle: 'Пользователи с административным доступом.',
      resource: 'users',
      searchPlaceholder: 'Поиск по ФИО, email или телефону',
      filters: [
        { key: 'active', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, { value: 'true', label: 'Активные' }, { value: 'false', label: 'Неактивные' }] },
      ],
      defaultValues: { full_name: '', email: '', phone: '', role: 'admin', is_active: true },
      fields: [
        { key: 'full_name', label: 'ФИО', type: 'text', required: true },
        { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'phone', label: 'Телефон', type: 'text' },
        { key: 'is_active', label: 'Активный статус', type: 'checkbox' },
      ],
      columns: [
        { key: 'full_name', label: 'Администратор' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Телефон' },
        { key: 'created_at', label: 'Создан', render: (row) => formatDate(String(row.created_at ?? '')) },
      ],
    },
    subjects: {
      key: 'subjects',
      title: 'Предметы',
      subtitle: 'Предметы, закреплённые за конкретными репетиторами.',
      resource: 'subjects',
      searchPlaceholder: 'Поиск по предмету или репетитору',
      filters: [{ key: 'tutor_id', label: 'Репетитор', type: 'select', options: [{ value: '', label: 'Все' }, ...tutorOptions] }],
      defaultValues: { name: '', tutor_id: '' },
      fields: [
        { key: 'name', label: 'Название предмета', type: 'text', required: true },
        { key: 'tutor_id', label: 'Репетитор', type: 'select', required: true, options: tutorOptions },
      ],
      columns: [
        { key: 'name', label: 'Предмет' },
        { key: 'tutor_name', label: 'Репетитор' },
      ],
    },
    topics: {
      key: 'topics',
      title: 'Темы',
      subtitle: 'Темы, материалы и учебный контент репетитора.',
      resource: 'topics',
      searchPlaceholder: 'Поиск по теме',
      defaultValues: { tutor_id: '', subject_id: '', title: '', order_number: 1, description: '', materials_count: 0, homework_bank_count: 0 },
      fields: [
        { key: 'tutor_id', label: 'Репетитор', type: 'select', required: true, options: tutorOptions },
        { key: 'subject_id', label: 'Предмет', type: 'select', required: true, options: subjectOptionsForTutor },
        { key: 'title', label: 'Тема', type: 'text', required: true },
        { key: 'order_number', label: 'Порядок', type: 'number' },
        { key: 'description', label: 'Описание', type: 'textarea' },
        { key: 'materials_count', label: 'Количество материалов', type: 'number' },
        { key: 'homework_bank_count', label: 'Банк ДЗ', type: 'number' },
      ],
      columns: [
        { key: 'title', label: 'Тема' },
        { key: 'subject_name', label: 'Предмет' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'materials_count', label: 'Материалы' },
        { key: 'homework_bank_count', label: 'ДЗ' },
      ],
    },
    lessons: {
      key: 'lessons',
      title: 'Занятия',
      subtitle: 'Расписание, переносы, отмены и ближайшие уроки.',
      resource: 'lessons',
      searchPlaceholder: 'Поиск по ученику, репетитору или теме',
      filters: [
        { key: 'status', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, ...lessonStatusOptions] },
        { key: 'starts_from', label: 'С даты', type: 'datetime-local' },
        { key: 'starts_to', label: 'По дату', type: 'datetime-local' },
      ],
      defaultValues: { topic_id: '', tutor_id: '', student_id: '', starts_at: '', duration_minutes: 60, format: 'online', status: 'scheduled', notes: '' },
      fields: [
        { key: 'tutor_id', label: 'Репетитор', type: 'select', required: true, options: tutorOptions },
        { key: 'topic_id', label: 'Тема', type: 'select', required: true, options: topicOptionsForTutor.length ? topicOptionsForTutor : topicOptions },
        { key: 'student_id', label: 'Ученик', type: 'select', required: true, options: studentOptions },
        { key: 'starts_at', label: 'Дата и время', type: 'datetime-local', required: true },
        { key: 'duration_minutes', label: 'Длительность, мин', type: 'number', required: true },
        { key: 'format', label: 'Формат', type: 'select', options: lessonFormatOptions, required: true },
        { key: 'status', label: 'Статус', type: 'select', options: lessonStatusOptions, required: true },
        { key: 'notes', label: 'Комментарий', type: 'textarea' },
      ],
      columns: [
        { key: 'starts_at', label: 'Дата и время', render: (row) => formatDate(String(row.starts_at ?? '')), sortValue: (row) => String(row.starts_at ?? '') },
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'topic_title', label: 'Тема' },
        { key: 'status', label: 'Статус', render: (row) => renderStatus(row.status as LessonStatus, 'lesson') },
      ],
    },
    assignments: {
      key: 'assignments',
      title: 'Задания',
      subtitle: 'Домашняя работа, зачёты, мини-экзамены, интерактивы и тесты.',
      resource: 'assignments',
      searchPlaceholder: 'Поиск по типу задания или ученику',
      filters: [
        { key: 'status', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, ...assignmentStatusOptions] },
        { key: 'student_id', label: 'Ученик', type: 'select', options: [{ value: '', label: 'Все ученики' }, ...studentOptions] },
        { key: 'tutor_id', label: 'Преподаватель', type: 'select', options: [{ value: '', label: 'Все преподаватели' }, ...tutorOptions] },
        { key: 'due_from', label: 'Срок от', type: 'datetime-local' },
        { key: 'due_to', label: 'Срок до', type: 'datetime-local' },
      ],
      defaultValues: { lesson_id: '', title: 'Домашняя работа', description: '', max_score: 10, due_at: '', status: 'assigned' },
      fields: [
        { key: 'lesson_id', label: 'Занятие', type: 'select', required: true, options: lessonOptions },
        { key: 'title', label: 'Тип задания', type: 'select', required: true, options: assignmentTypeOptions },
        { key: 'description', label: 'Описание', type: 'textarea', required: true },
        { key: 'max_score', label: 'Максимальный балл', type: 'number', required: true },
        { key: 'due_at', label: 'Срок сдачи', type: 'datetime-local', required: true },
        { key: 'status', label: 'Статус', type: 'select', required: true, options: assignmentStatusOptions },
      ],
      columns: [
        { key: 'title', label: 'Задание' },
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'due_at', label: 'Срок', render: (row) => formatDate(String(row.due_at ?? '')) },
        { key: 'status', label: 'Статус', render: (row) => renderStatus(row.status as AssignmentStatus, 'assignment') },
      ],
    },
    submissions: {
      key: 'submissions',
      title: 'Оценки и сдачи',
      subtitle: 'Ответы учеников, оценки, комментарии и динамика успеваемости.',
      resource: 'submissions',
      searchPlaceholder: 'Поиск по ученику, репетитору или типу задания',
      filters: [
        { key: 'submitted_from', label: 'Сдано от', type: 'datetime-local' },
        { key: 'submitted_to', label: 'Сдано до', type: 'datetime-local' },
        { key: 'checked_from', label: 'Проверено от', type: 'datetime-local' },
        { key: 'checked_to', label: 'Проверено до', type: 'datetime-local' },
      ],
      defaultValues: { assignment_id: '', submitted_at: '', answer_text: '', file_url: '', score: '', teacher_comment: '', checked_at: '' },
      fields: [
        { key: 'assignment_id', label: 'Задание', type: 'select', required: true, options: assignmentOptions },
        { key: 'submitted_at', label: 'Сдано', type: 'datetime-local' },
        { key: 'answer_text', label: 'Ответ', type: 'textarea' },
        { key: 'file_url', label: 'Файл / ссылка', type: 'text' },
        { key: 'score', label: 'Оценка', type: 'number' },
        { key: 'teacher_comment', label: 'Комментарий преподавателя', type: 'textarea' },
        { key: 'checked_at', label: 'Проверено', type: 'datetime-local' },
      ],
      columns: [
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'assignment_title', label: 'Задание' },
        { key: 'score', label: 'Оценка', sortValue: (row) => Number(row.score ?? 0) },
        { key: 'submitted_at', label: 'Сдано', render: (row) => formatDate(String(row.submitted_at ?? '')) },
      ],
    },
    payments: {
      key: 'payments',
      title: 'Оплаты',
      subtitle: 'Учёт платежей, задолженности и доходы преподавателей.',
      resource: 'payments',
      searchPlaceholder: 'Поиск по ученику, репетитору или коду транзакции',
      filters: [
        { key: 'status', label: 'Статус', type: 'select', options: [{ value: '', label: 'Все' }, ...paymentStatusOptions] },
        { key: 'paid_from', label: 'Оплата от', type: 'datetime-local' },
        { key: 'paid_to', label: 'Оплата до', type: 'datetime-local' },
      ],
      defaultValues: { tutor_id: '', subject_id: '', topic_id: '', lesson_date: '', lesson_id: '', amount: 0, platform_fee: 0, tutor_payout: 0, status: 'pending', transaction_code: '', paid_at: '' },
      fields: [
        { key: 'tutor_id', label: 'Преподаватель', type: 'select', required: true, options: tutorOptions },
        { key: 'subject_id', label: 'Предмет', type: 'select', required: true, options: subjectOptionsForTutor },
        { key: 'topic_id', label: 'Тема', type: 'select', required: true, options: paymentTopicOptions },
        { key: 'lesson_date', label: 'Дата занятия', type: 'date' },
        { key: 'lesson_id', label: 'Занятие', type: 'select', required: true, options: paymentLessonOptions },
        { key: 'amount', label: 'Сумма оплаты', type: 'number', required: true },
        { key: 'status', label: 'Статус', type: 'select', required: true, options: paymentStatusOptions },
        { key: 'paid_at', label: 'Дата и время оплаты', type: 'datetime-local' },
      ],
      columns: [
        { key: 'paid_at', label: 'Дата и время', render: (row) => formatDate(String(row.paid_at ?? '')) },
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Преподаватель' },
        { key: 'transaction_code', label: 'Код транзакции' },
        { key: 'amount', label: 'Сумма', render: (row) => formatMoney(Number(row.amount ?? 0)), sortValue: (row) => Number(row.amount ?? 0) },
        { key: 'platform_fee', label: 'Доход платформы', render: (row) => formatMoney(Number(row.platform_fee ?? 0)), sortValue: (row) => Number(row.platform_fee ?? 0) },
        { key: 'status', label: 'Статус', render: (row) => renderStatus(row.status as PaymentStatus, 'payment') },
      ],
    },
  }), [assignmentOptions, lessonOptions, lessonStatusOptions, parentOptions, paymentLessonOptions, paymentTopicOptions, selectedTutorId, studentOptions, subjectNameOptions, subjectOptions, subjectOptionsForTutor, subjects, topicOptions, topicOptionsForTutor, tutorOptions])

  const currentConfig = currentResourceKey ? resourceConfigs[currentResourceKey] : null

  useEffect(() => {
    void bootstrap()
  }, [])

  useEffect(() => {
    if (!currentResourceKey) return
    const config = resourceConfigs[currentResourceKey]
    setFormState({ ...config.defaultValues })
    setEditingId(null)
  }, [currentResourceKey])

  useEffect(() => {
    if (section !== 'payments' || paymentsView !== 'add') return
    setTimeout(() => openCreate(), 0)
  }, [section, paymentsView])

  useEffect(() => {
    if (currentConfig?.key !== 'payments') return
    const lessonId = Number(formState.lesson_id ?? 0)
    if (!lessonId) return
    const lesson = lessons.find((item) => item.id === lessonId)
    const tutor = lesson ? users.find((item) => item.id === lesson.tutor_id) : null
    setFormState((previous) => {
      const next = { ...previous }
      if ((!next.amount || Number(next.amount) === 0) && tutor?.lesson_price) next.amount = Number(tutor.lesson_price)
      if (!next.paid_at && lesson?.starts_at) next.paid_at = toDateTimeLocal(lesson.starts_at)
      return next
    })
  }, [currentConfig?.key, formState.lesson_id, lessons, users])

  useEffect(() => {
    if (currentConfig?.key !== 'payments') return
    const subjectIsValid = !formState.subject_id || subjectOptionsForTutor.some((option) => String(option.value) === String(formState.subject_id))
    const topicIsValid = !formState.topic_id || paymentTopicOptions.some((option) => String(option.value) === String(formState.topic_id))
    const lessonIsValid = !formState.lesson_id || paymentLessonOptions.some((option) => String(option.value) === String(formState.lesson_id))
    if (subjectIsValid && topicIsValid && lessonIsValid) return
    setFormState((previous) => ({
      ...previous,
      subject_id: subjectIsValid ? previous.subject_id : '',
      topic_id: topicIsValid ? previous.topic_id : '',
      lesson_id: lessonIsValid ? previous.lesson_id : '',
    }))
  }, [currentConfig?.key, formState.lesson_id, formState.subject_id, formState.topic_id, paymentLessonOptions, paymentTopicOptions, subjectOptionsForTutor])

  const bootstrap = async () => {
    setLoading(true)
    try {
      const [usersData, subjectsData, topicsData, lessonsData, assignmentsData, submissionsData, paymentsData, dashboardData] = await Promise.all([
        api.users(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.subjects(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.topics(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.lessons(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.assignments(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.submissions(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.payments(`?page=1&page_size=${MAX_PAGE_SIZE}`),
        api.dashboard(),
      ])
      setUsers(usersData.items)
      setSubjects(subjectsData.items)
      setTopics(topicsData.items)
      setLessons(lessonsData.items)
      setAssignments(assignmentsData.items)
      setSubmissions(submissionsData.items)
      setPayments(paymentsData.items)
      setLegacyDashboard(dashboardData)
    } catch (error) {
      setMessage({ tone: 'error', text: extractErrorMessage(error) })
    } finally {
      setLoading(false)
    }
  }

  const rowsByResource = useMemo<Record<TableKey, RowRecord[]>>(() => ({
    students: students as unknown as RowRecord[],
    tutors: tutors as unknown as RowRecord[],
    parents: parents as unknown as RowRecord[],
    admins: admins as unknown as RowRecord[],
    subjects: subjects as unknown as RowRecord[],
    topics: topics as unknown as RowRecord[],
    lessons: lessons as unknown as RowRecord[],
    assignments: assignments as unknown as RowRecord[],
    submissions: submissions as unknown as RowRecord[],
    payments: payments as unknown as RowRecord[],
  }), [admins, assignments, lessons, parents, payments, students, subjects, submissions, topics, tutors])

  const baseRows = useMemo<RowRecord[]>(() => currentResourceKey ? rowsByResource[currentResourceKey] ?? [] : [], [currentResourceKey, rowsByResource])

  const sortedRows = useMemo(() => {
    if (!currentConfig) return []

    const rangePairs: Array<[string, string, string]> = [
      ['starts_at', 'starts_from', 'starts_to'],
      ['due_at', 'due_from', 'due_to'],
      ['submitted_at', 'submitted_from', 'submitted_to'],
      ['checked_at', 'checked_from', 'checked_to'],
      ['paid_at', 'paid_from', 'paid_to'],
    ]

    let filteredRows = baseRows.filter((row) => {
      const searchValue = search.trim().toLocaleLowerCase('ru-RU')
      const searchTarget = buildSearchValue(row)
      const searchMatches = !searchValue || searchTarget.includes(searchValue)
      const selectedFilterStudent = filters.student_id ? users.find((user) => String(user.id) === filters.student_id) : null
      const selectedFilterTutor = filters.tutor_id ? users.find((user) => String(user.id) === filters.tutor_id) : null

      const roleMatches = currentConfig.resource !== 'users' || String(row.role) === roleByTableKey(currentConfig.key)

      const activeMatches = !filters.active || String(Boolean(row.is_active)) === filters.active
      const statusMatches = !filters.status || String(row.status ?? '') === filters.status
      const tutorMatches =
        !filters.tutor_id ||
        String(row.tutor_id ?? '') === filters.tutor_id ||
        String(row.tutor_name ?? '') === selectedFilterTutor?.full_name
      const studentMatches =
        !filters.student_id ||
        String(row.student_id ?? '') === filters.student_id ||
        String(row.student_name ?? '') === selectedFilterStudent?.full_name

      const rangesMatch = rangePairs.every(([rowKey, fromKey, toKey]) => {
        const rawValue = row[rowKey]
        if (!rawValue || typeof rawValue !== 'string') return true
        const rowTime = new Date(rawValue).getTime()
        if (filters[fromKey] && rowTime < new Date(filters[fromKey]).getTime()) return false
        if (filters[toKey] && rowTime > new Date(filters[toKey]).getTime()) return false
        return true
      })

      return searchMatches && roleMatches && activeMatches && statusMatches && tutorMatches && studentMatches && rangesMatch
    })

    if (!sortState) return filteredRows
    const column = currentConfig.columns.find((item) => item.key === sortState.key)
    filteredRows = [...filteredRows].sort((left, right) => {
      const leftValue = column?.sortValue ? column.sortValue(left) : left[sortState.key]
      const rightValue = column?.sortValue ? column.sortValue(right) : right[sortState.key]
      const comparableLeft = toComparableValue(leftValue)
      const comparableRight = toComparableValue(rightValue)
      if (comparableLeft === null && comparableRight === null) return 0
      if (comparableLeft === null) return 1
      if (comparableRight === null) return -1
      if (comparableLeft < comparableRight) return sortState.direction === 'asc' ? -1 : 1
      if (comparableLeft > comparableRight) return sortState.direction === 'asc' ? 1 : -1
      return 0
    })

    return filteredRows
  }, [baseRows, currentConfig, filters, search, sortState, users])

  const activeFilterCount = Object.values(filters).filter(Boolean).length
  const usesFilterModal = Boolean(currentConfig?.filters?.some((item) => item.type === 'datetime-local') || (currentConfig?.filters?.length ?? 0) > 2)

  const reportStartIso = reportPeriodStart ? new Date(`${reportPeriodStart}T00:00:00`).toISOString() : null
  const reportEndIso = reportPeriodEnd ? new Date(`${reportPeriodEnd}T23:59:59`).toISOString() : null
  const lessonsReportStartIso = lessonsReportStart ? new Date(`${lessonsReportStart}T00:00:00`).toISOString() : null
  const lessonsReportEndIso = lessonsReportEnd ? new Date(`${lessonsReportEnd}T23:59:59`).toISOString() : null

  const lessonsInReportPeriod = useMemo(() => lessons.filter((lesson) => isWithinRange(lesson.starts_at, lessonsReportStartIso, lessonsReportEndIso)), [lessons, lessonsReportEndIso, lessonsReportStartIso])
  const paymentsInReportPeriod = useMemo(() => payments.filter((payment) => isWithinRange(payment.paid_at ?? payment.lesson_starts_at ?? null, reportStartIso, reportEndIso)), [payments, reportEndIso, reportStartIso])
  const unpaidLessons = useMemo(
    () =>
      lessons
        .filter((lesson) => lesson.status !== 'canceled')
        .filter((lesson) => {
          const payment = paymentByLessonId.get(lesson.id)
          return !payment || payment.status !== 'paid'
        }),
    [lessons, paymentByLessonId],
  )

  const studentsWithDebts = useMemo(() => {
    const grouped = new Map<number, { student_name: string; unpaid_count: number; debt_amount: number }>()
    for (const lesson of unpaidLessons) {
      const payment = paymentByLessonId.get(lesson.id)
      const amount = payment ? Number(payment.amount ?? 0) : 0
      const existing = grouped.get(lesson.student_id) ?? { student_name: lesson.student_name ?? 'Ученик', unpaid_count: 0, debt_amount: 0 }
      existing.unpaid_count += 1
      existing.debt_amount += amount
      grouped.set(lesson.student_id, existing)
    }
    return [...grouped.entries()].map(([studentId, value]) => ({ student_id: studentId, ...value })).sort((left, right) => right.debt_amount - left.debt_amount)
  }, [paymentByLessonId, unpaidLessons])

  const teacherIncomeRows = useMemo(() => {
    const grouped = new Map<number, { tutor_name: string; lessons_count: number; paid_lessons: number; income: number; platform_fee: number }>()
    for (const lesson of lessons) {
      const payment = paymentByLessonId.get(lesson.id)
      const existing = grouped.get(lesson.tutor_id) ?? {
        tutor_name: lesson.tutor_name ?? 'Репетитор',
        lessons_count: 0,
        paid_lessons: 0,
        income: 0,
        platform_fee: 0,
      }
      existing.lessons_count += 1
      if (payment?.status === 'paid') {
        existing.paid_lessons += 1
        existing.income += Number(payment.tutor_payout ?? 0)
        existing.platform_fee += Number(payment.platform_fee ?? 0)
      }
      grouped.set(lesson.tutor_id, existing)
    }
    return [...grouped.entries()].map(([tutorId, value]) => ({ tutor_id: tutorId, ...value })).sort((left, right) => right.income - left.income)
  }, [lessons, paymentByLessonId])

  const subjectAnalytics = useMemo(() => {
    const grouped = new Map<string, { tutor_ids: Set<number>; student_ids: Set<number>; lesson_count: number; income: number; prices: number[]; paymentAmounts: number[] }>()
    for (const lesson of lessons) {
      const topic = topicLookup.get(lesson.topic_id)
      const subject = topic ? subjectLookup.get(topic.subject_id) : undefined
      if (!subject) continue
      const key = subject.name
      const payment = paymentByLessonId.get(lesson.id)
      const tutor = userLookup.get(subject.tutor_id)
      const existing = grouped.get(key) ?? { tutor_ids: new Set<number>(), student_ids: new Set<number>(), lesson_count: 0, income: 0, prices: [], paymentAmounts: [] }
      existing.tutor_ids.add(subject.tutor_id)
      existing.student_ids.add(lesson.student_id)
      existing.lesson_count += 1
      existing.income += payment?.status === 'paid' ? Number(payment.amount ?? 0) : 0
      if (tutor?.lesson_price) existing.prices.push(Number(tutor.lesson_price))
      if (payment?.amount) existing.paymentAmounts.push(Number(payment.amount))
      grouped.set(key, existing)
    }
    return [...grouped.entries()].map(([subjectName, value]) => ({
      subject_name: subjectName,
      tutors_count: value.tutor_ids.size,
      students_count: value.student_ids.size,
      lesson_count: value.lesson_count,
      income: value.income,
      average_price: value.prices.length
        ? value.prices.reduce((sum, item) => sum + item, 0) / value.prices.length
        : value.paymentAmounts.length
          ? value.paymentAmounts.reduce((sum, item) => sum + item, 0) / value.paymentAmounts.length
          : 0,
    })).sort((left, right) => right.lesson_count - left.lesson_count)
  }, [lessons, paymentByLessonId, subjectLookup, topicLookup, userLookup])

  const selectedStudent = useMemo(() => students.find((student) => String(student.id) === selectedStudentReportId) ?? null, [selectedStudentReportId, students])
  const selectedTutor = useMemo(() => tutors.find((tutor) => String(tutor.id) === selectedTutorReportId) ?? null, [selectedTutorReportId, tutors])

  const selectedStudentLessons = useMemo(() => selectedStudent ? lessons.filter((lesson) => lesson.student_id === selectedStudent.id) : [], [lessons, selectedStudent])
  const selectedStudentPayments = useMemo(() => selectedStudent ? payments.filter((payment) => payment.student_name === selectedStudent.full_name) : [], [payments, selectedStudent])
  const selectedStudentSubmissions = useMemo(() => selectedStudent ? submissions.filter((submission) => submission.student_name === selectedStudent.full_name && submission.score !== null && submission.score !== undefined) : [], [selectedStudent, submissions])

  const selectedTutorLessons = useMemo(() => selectedTutor ? lessons.filter((lesson) => lesson.tutor_id === selectedTutor.id) : [], [lessons, selectedTutor])
  const selectedTutorPayments = useMemo(() => selectedTutor ? payments.filter((payment) => payment.tutor_name === selectedTutor.full_name) : [], [payments, selectedTutor])
  const selectedTutorSubmissions = useMemo(() => selectedTutor ? submissions.filter((submission) => submission.tutor_name === selectedTutor.full_name && submission.score !== null && submission.score !== undefined) : [], [selectedTutor, submissions])

  const dashboardSummary = useMemo(() => {
    const studentsCount = students.length
    const tutorsCount = tutors.length
    const parentsCount = parents.length
    const subjectCount = new Set(subjects.map((subject) => subject.name)).size
    const lessonsThisMonth = lessons.filter((lesson) => new Date(lesson.starts_at) >= currentMonthStart).length
    const upcomingLessons = lessons
      .filter((lesson) => new Date(lesson.starts_at) >= new Date() && lesson.status !== 'canceled')
      .sort((left, right) => new Date(left.starts_at).getTime() - new Date(right.starts_at).getTime())
      .slice(0, 5)
    const incomeThisMonth = payments
      .filter((payment) => payment.status === 'paid' && payment.paid_at && new Date(payment.paid_at) >= currentMonthStart)
      .reduce((sum, payment) => sum + Number(payment.platform_fee ?? 0), 0)
    const totalDebt = studentsWithDebts.reduce((sum, item) => sum + item.debt_amount, 0)
    const popularSubjects = subjectAnalytics.slice(0, 5)
    return { studentsCount, tutorsCount, parentsCount, subjectCount, lessonsThisMonth, upcomingLessons, incomeThisMonth, totalDebt, popularSubjects }
  }, [currentMonthStart, lessons, parents.length, payments, students.length, studentsWithDebts, subjectAnalytics, subjects, tutors.length])

  const paymentReportSummary = useMemo(() => {
    const paid = payments.filter((payment) => payment.status === 'paid')
    const filteredPayments = paymentsInReportPeriod.filter((payment) => {
      const studentMatches = !selectedStudent || payment.student_name === selectedStudent.full_name
      const tutorMatches = !selectedTutor || payment.tutor_name === selectedTutor.full_name
      return studentMatches && tutorMatches
    })
    const filteredPaidPayments = filteredPayments.filter((payment) => payment.status === 'paid')
    const filteredUnpaidLessons = unpaidLessons.filter((lesson) => {
      const studentMatches = !selectedStudent || lesson.student_id === selectedStudent.id
      const tutorMatches = !selectedTutor || lesson.tutor_id === selectedTutor.id
      return studentMatches && tutorMatches
    })
    const totalPlatformIncome = paid.reduce((sum, payment) => sum + Number(payment.platform_fee ?? 0), 0)
    const periodPlatformIncome = filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.platform_fee ?? 0), 0)
    const selectedStudentIncome = filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0)
    const selectedTutorIncome = filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.tutor_payout ?? 0), 0)
    const selectedTutorPlatformIncome = filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.platform_fee ?? 0), 0)
    const paidLessonsCount = filteredPaidPayments.length
    const unpaidLessonsCount = filteredUnpaidLessons.length
    const averageCheck = filteredPaidPayments.length ? filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0) / filteredPaidPayments.length : 0
    const selectedTutorAverage = filteredPaidPayments.length
      ? filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.tutor_payout ?? 0), 0) / filteredPaidPayments.length
      : 0
    const selectedStudentAverage = filteredPaidPayments.length
      ? filteredPaidPayments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0) / filteredPaidPayments.length
      : 0
    return {
      totalPlatformIncome,
      periodPlatformIncome,
      selectedStudentIncome,
      selectedTutorIncome,
      selectedTutorPlatformIncome,
      paidLessonsCount,
      unpaidLessonsCount,
      averageCheck,
      selectedTutorAverage,
      selectedStudentAverage,
      selectedStudentPaidCount: filteredPaidPayments.length,
      selectedTutorPaidCount: filteredPaidPayments.length,
      selectedStudentUnpaidCount: filteredUnpaidLessons.length,
      selectedTutorUnpaidCount: filteredUnpaidLessons.length,
      filteredPaidCount: filteredPaidPayments.length,
      filteredUnpaidCount: filteredUnpaidLessons.length,
    }
  }, [payments, paymentsInReportPeriod, selectedStudent, selectedStudentPayments, selectedTutor, selectedTutorPayments, unpaidLessons])

  const openCreate = () => {
    if (!currentConfig) return
    setEditingId(null)
    setFormState({ ...currentConfig.defaultValues })
    setIsEditorOpen(true)
  }

  const openEdit = (row: RowRecord) => {
    if (!currentConfig) return
    const normalized = { ...currentConfig.defaultValues, ...row }
    for (const field of currentConfig.fields) {
      if (field.type === 'datetime-local' && typeof normalized[field.key] === 'string' && normalized[field.key]) {
        normalized[field.key] = toDateTimeLocal(String(normalized[field.key]))
      }
    }
    setEditingId(Number(row.id))
    setFormState(normalized)
    setIsEditorOpen(true)
  }

  const closeEditor = () => {
    setIsEditorOpen(false)
    setEditingId(null)
    if (currentConfig) setFormState({ ...currentConfig.defaultValues })
  }

  const openDetails = (row: RowRecord) => setDetailsRow(row)
  const closeDetails = () => setDetailsRow(null)
  const openDelete = (row: RowRecord) => setDeleteRow(row)
  const closeDelete = () => setDeleteRow(null)

  const handleFormFieldChange = (key: string, value: unknown) => {
    setFormState((previous) => {
      const next = { ...previous, [key]: value }

      if (currentConfig?.key === 'payments') {
        if (key === 'tutor_id') {
          next.subject_id = ''
          next.topic_id = ''
          next.lesson_date = ''
          next.lesson_id = ''
          next.amount = 0
          next.paid_at = ''
        }
        if (key === 'subject_id') {
          next.topic_id = ''
          next.lesson_date = ''
          next.lesson_id = ''
          next.amount = 0
          next.paid_at = ''
        }
        if (key === 'topic_id') {
          next.lesson_date = ''
          next.lesson_id = ''
          next.amount = 0
          next.paid_at = ''
        }
        if (key === 'lesson_date') {
          next.lesson_id = ''
          next.amount = 0
          next.paid_at = ''
        }
      }

      if (currentConfig?.key === 'topics' && key === 'tutor_id') {
        next.subject_id = ''
      }

      if (currentConfig?.key === 'lessons' && key === 'tutor_id') {
        next.topic_id = ''
      }

      return next
    })
  }

  const resetFiltersAndSearch = () => {
    setSearch('')
    setFilters({})
    setSortState(null)
  }

  const validateCurrentForm = () => {
    if (!currentConfig) return null
    const missing = currentConfig.fields.filter((field) => field.required).filter((field) => {
      const value = formState[field.key]
      if (field.type === 'checkbox') return value !== true && value !== false
      if (field.type === 'multiselect') return !Array.isArray(value) || value.length === 0
      return value === '' || value === null || value === undefined
    })
    if (missing.length) return `Заполните обязательные поля: ${missing.map((field) => field.label).join(', ')}`
    if ('email' in formState) {
      const email = String(formState.email ?? '').trim()
      if (email && !email.includes('@')) return 'Укажите email в формате name@example.com'
    }
    return null
  }

  const normalizePayload = (tableKey: TableKey) => {
    const payload = { ...formState }
    const arrayKeys = ['subject_ids', 'subject_names', 'tutor_ids', 'parent_ids', 'child_ids']
    const numericKeys = ['tutor_id', 'subject_id', 'topic_id', 'student_id', 'lesson_id', 'assignment_id', 'duration_minutes', 'order_number', 'materials_count', 'homework_bank_count', 'experience_years', 'max_score', 'score', 'amount', 'platform_fee', 'tutor_payout', 'lesson_price']
    const datetimeKeys = ['starts_at', 'due_at', 'submitted_at', 'checked_at', 'paid_at']

    for (const key of Object.keys(payload)) {
      if (arrayKeys.includes(key)) {
        payload[key] = Array.isArray(payload[key]) ? payload[key] : []
        continue
      }
      if (payload[key] === '') payload[key] = null
      if (numericKeys.includes(key) && payload[key] !== null && payload[key] !== undefined) payload[key] = Number(payload[key])
      if (datetimeKeys.includes(key)) payload[key] = fromDateTimeLocal(payload[key])
    }

    if (tableKey === 'students') payload.role = 'student'
    if (tableKey === 'tutors') payload.role = 'tutor'
    if (tableKey === 'parents') payload.role = 'parent'
    if (tableKey === 'admins') payload.role = 'admin'
    if (tableKey === 'payments') {
      const amount = Number(payload.amount ?? 0)
      const platformFee = Math.round(amount * 0.15 * 100) / 100
      payload.platform_fee = platformFee
      payload.tutor_payout = Math.round((amount - platformFee) * 100) / 100
      payload.transaction_code = payload.transaction_code || `TX-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`
      if (!payload.paid_at && payload.status === 'paid') {
        const lesson = lessons.find((item) => item.id === Number(payload.lesson_id))
        payload.paid_at = lesson?.starts_at ?? new Date().toISOString()
      }
      delete payload.tutor_id
      delete payload.subject_id
      delete payload.topic_id
      delete payload.lesson_date
    }
    return payload
  }

  const saveCurrent = async () => {
    if (!currentConfig) return
    const validationError = validateCurrentForm()
    if (validationError) {
      setMessage({ tone: 'error', text: validationError })
      return
    }

    setSaving(true)
    try {
      const payload = normalizePayload(currentConfig.key)
      if (editingId) {
        await api.update(currentConfig.resource, editingId, payload)
        setMessage({ tone: 'success', text: 'Изменения сохранены' })
      } else {
        await api.create(currentConfig.resource, payload)
        setMessage({ tone: 'success', text: 'Запись успешно добавлена' })
      }
      await bootstrap()
      closeEditor()
    } catch (error) {
      setMessage({ tone: 'error', text: extractErrorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!currentConfig || !deleteRow) return
    setSaving(true)
    try {
      await api.remove(currentConfig.resource, Number(deleteRow.id))
      setMessage({ tone: 'success', text: 'Запись удалена' })
      await bootstrap()
      closeDelete()
    } catch (error) {
      setMessage({ tone: 'error', text: extractErrorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  const toggleSort = (key: string) => {
    setSortState((previous) => {
      if (!previous || previous.key !== key) return { key, direction: 'asc' }
      if (previous.direction === 'asc') return { key, direction: 'desc' }
      return null
    })
  }

  const renderTopbarDescription = () => {
    if (section === 'dashboard') return 'Краткая сводка по платформе: пользователи, занятия, долги и популярные предметы.'
    if (section === 'payments') return 'Оплаты, отчёты, задолженности и доходы преподавателей.'
    return currentConfig?.subtitle ?? ''
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">РП</div>
          <div>
            <strong>РепетиторПро</strong>
            <p>Админ-панель</p>
          </div>
        </div>

        <nav className="nav-list">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${section === item.key ? 'nav-item--active' : ''}`}
                onClick={() => {
                  resetFiltersAndSearch()
                  setSection(item.key)
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footnote">
          <p>Фактический стек</p>
          <span>Локально SQLite, на сервере PostgreSQL</span>
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <div>
            <h2>{section === 'dashboard' ? 'Главная страница' : currentConfig?.title ?? navigation.find((item) => item.key === section)?.label}</h2>
            <p>{renderTopbarDescription()}</p>
          </div>
          <div className="toolbar-actions">
            <button type="button" className="icon-button" onClick={() => void bootstrap()} title="Обновить">
              <RefreshCcw size={16} />
            </button>
          </div>
        </header>

        {message ? <div className={`alert alert--${message.tone}`}>{message.text}</div> : null}

        {section === 'users' ? (
          <SectionTabs
            tabs={[
              { key: 'students', label: 'Ученики' },
              { key: 'tutors', label: 'Репетиторы' },
              { key: 'parents', label: 'Родители' },
              { key: 'admins', label: 'Администраторы' },
            ]}
            current={userView}
            onChange={(next) => {
              resetFiltersAndSearch()
              setUserView(next as typeof userView)
            }}
          />
        ) : null}

        {section === 'payments' ? (
          <SectionTabs
            tabs={[
              { key: 'table', label: 'Таблица оплат' },
              { key: 'add', label: 'Добавить оплату' },
              { key: 'reports', label: 'Отчёты' },
              { key: 'debts', label: 'Задолженности' },
              { key: 'income', label: 'Доходы преподавателей' },
            ]}
            current={paymentsView}
            onChange={(next) => {
              resetFiltersAndSearch()
              setPaymentsView(next as typeof paymentsView)
            }}
          />
        ) : null}

        {section === 'subjects' ? (
          <SectionTabs
            tabs={[
              { key: 'table', label: 'Таблица' },
              { key: 'reports', label: 'Отчёты' },
            ]}
            current={subjectsView}
            onChange={(next) => {
              resetFiltersAndSearch()
              setSubjectsView(next as typeof subjectsView)
            }}
          />
        ) : null}

        {section === 'lessons' ? (
          <SectionTabs
            tabs={[
              { key: 'table', label: 'Таблица' },
              { key: 'reports', label: 'Отчёты' },
            ]}
            current={lessonsView}
            onChange={(next) => {
              resetFiltersAndSearch()
              setLessonsView(next as typeof lessonsView)
            }}
          />
        ) : null}

        {section === 'submissions' ? (
          <SectionTabs
            tabs={[
              { key: 'table', label: 'Таблица' },
              { key: 'reports', label: 'Отчёты' },
            ]}
            current={submissionsView}
            onChange={(next) => {
              resetFiltersAndSearch()
              setSubmissionsView(next as typeof submissionsView)
            }}
          />
        ) : null}

        {loading && !users.length ? <LoadingBlock /> : null}

        {section === 'dashboard' ? (
          <DashboardView summary={dashboardSummary} />
        ) : section === 'payments' && paymentsView === 'reports' ? (
          <PaymentsReportsView
            reportPeriodStart={reportPeriodStart}
            reportPeriodEnd={reportPeriodEnd}
            onPeriodStartChange={setReportPeriodStart}
            onPeriodEndChange={setReportPeriodEnd}
            studentOptions={studentOptions}
            tutorOptions={tutorOptions}
            selectedStudentReportId={selectedStudentReportId}
            selectedTutorReportId={selectedTutorReportId}
            onStudentChange={setSelectedStudentReportId}
            onTutorChange={setSelectedTutorReportId}
            summary={paymentReportSummary}
            studentsWithDebts={studentsWithDebts}
            unpaidLessons={unpaidLessons}
          />
        ) : section === 'payments' && paymentsView === 'debts' ? (
          <PaymentsDebtsView studentsWithDebts={studentsWithDebts} unpaidLessons={unpaidLessons} />
        ) : section === 'payments' && paymentsView === 'income' ? (
          <PaymentsIncomeView rows={teacherIncomeRows} sortDirection={teacherIncomeSort} onSortChange={setTeacherIncomeSort} />
        ) : section === 'subjects' && subjectsView === 'reports' ? (
          <SubjectsReportsView rows={subjectAnalytics} selectedSubject={selectedSubjectReport} onSubjectChange={setSelectedSubjectReport} />
        ) : section === 'lessons' && lessonsView === 'reports' ? (
          <LessonsReportsView
            lessonsInPeriod={lessonsInReportPeriod}
            periodStart={lessonsReportStart}
            periodEnd={lessonsReportEnd}
            onPeriodStartChange={setLessonsReportStart}
            onPeriodEndChange={setLessonsReportEnd}
            studentOptions={studentOptions}
            tutorOptions={tutorOptions}
            selectedStudentId={selectedStudentReportId}
            selectedTutorId={selectedTutorReportId}
            onStudentChange={setSelectedStudentReportId}
            onTutorChange={setSelectedTutorReportId}
          />
        ) : section === 'submissions' && submissionsView === 'reports' ? (
          <GradesReportsView
            students={students}
            subjects={subjectAnalytics.map((item) => item.subject_name)}
            submissions={submissions}
            assignmentLookup={assignmentLookup}
            lessonLookup={lessonLookup}
            topicLookup={topicLookup}
            subjectLookup={subjectLookup}
            selectedStudent={selectedStudent}
            selectedStudentId={selectedStudentReportId}
            onStudentChange={setSelectedStudentReportId}
            selectedSubject={selectedSubjectReport}
            onSubjectChange={setSelectedSubjectReport}
          />
        ) : (
          <div className="workspace">
            {section === 'payments' && paymentsView === 'add' ? (
              <section className="hero-panel">
                <div className="activity-block">
                  <h2>Добавление оплаты</h2>
                  <p>Оплата создаётся через форму с привязкой к занятию. Технические ID вручную не вводятся.</p>
                  <div className="toolbar-actions">
                    <button type="button" className="primary-button" onClick={openCreate}>
                      <Plus size={16} />
                      <span>Новая оплата</span>
                    </button>
                  </div>
                </div>
                <div className="metrics-grid">
                  <MetricPanel title="Всего оплат" value={String(payments.length)} />
                  <MetricPanel title="Ожидают оплаты" value={String(payments.filter((item) => item.status === 'pending').length)} />
                </div>
              </section>
            ) : null}

            {currentConfig ? (
              <section className="table-area">
                <div className="filters-bar">
                  <div className="searchbox">
                    <Search size={16} />
                    <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={currentConfig.searchPlaceholder} />
                  </div>

                  {currentConfig.filters?.map((filter) =>
                    !usesFilterModal ? (
                      <FilterControl
                        key={filter.key}
                        filter={filter}
                        value={filters[filter.key] ?? ''}
                        onChange={(value) => setFilters((previous) => ({ ...previous, [filter.key]: value }))}
                      />
                    ) : null,
                  )}

                  {usesFilterModal ? (
                    <button type="button" className="secondary-button filters-button" onClick={() => setIsFiltersOpen(true)}>
                      <SlidersHorizontal size={16} />
                      <span>{activeFilterCount > 0 ? `Фильтры (${activeFilterCount})` : 'Фильтры'}</span>
                    </button>
                  ) : null}

                  {!(section === 'payments' && paymentsView === 'add') ? (
                    <button type="button" className="primary-button add-button" onClick={openCreate}>
                      <Plus size={16} />
                      <span>Добавить запись</span>
                    </button>
                  ) : null}
                </div>

                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {currentConfig.columns.map((column) => (
                          <th key={column.key}>
                            <button type="button" className="sort-button" onClick={() => toggleSort(column.key)}>
                              <span>{column.label}</span>
                              {sortState?.key === column.key ? (sortState.direction === 'asc' ? <ArrowDownAZ size={14} /> : <ArrowUpAZ size={14} />) : <ArrowDownUp size={14} />}
                            </button>
                          </th>
                        ))}
                        <th className="actions-cell actions-cell--wide">Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={currentConfig.columns.length + 1}><LoadingInline /></td>
                        </tr>
                      ) : sortedRows.length === 0 ? (
                        <tr>
                          <td colSpan={currentConfig.columns.length + 1}><div className="empty-state">Ничего не найдено</div></td>
                        </tr>
                      ) : (
                        sortedRows.map((row) => (
                          <tr key={Number(row.id)} className="clickable-row" onClick={() => openDetails(row)}>
                            {currentConfig.columns.map((column) => (
                              <td key={column.key}>{column.render ? column.render(row) : stringifyValue(row[column.key])}</td>
                            ))}
                            <td className="actions-cell actions-cell--wide">
                              <button type="button" className="row-action" title="Просмотр" onClick={(event) => { event.stopPropagation(); openDetails(row) }}>
                                <Eye size={14} />
                              </button>
                              <button type="button" className="row-action" title="Редактировать" onClick={(event) => { event.stopPropagation(); openEdit(row) }}>
                                <Pencil size={14} />
                              </button>
                              <button type="button" className="row-action row-action--danger" title="Удалить" onClick={(event) => { event.stopPropagation(); openDelete(row) }}>
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {section === 'users' && userView === 'students' ? (
              <StudentReportsView
                students={students}
                subjects={subjectAnalytics.map((item) => item.subject_name)}
                payments={payments}
                unpaidLessons={unpaidLessons}
                selectedStudent={selectedStudent}
                selectedStudentId={selectedStudentReportId}
                onStudentChange={setSelectedStudentReportId}
                selectedSubject={selectedSubjectReport}
                onSubjectChange={setSelectedSubjectReport}
                selectedStudentLessons={selectedStudentLessons}
                selectedStudentPayments={selectedStudentPayments}
                selectedStudentSubmissions={selectedStudentSubmissions}
                assignmentLookup={assignmentLookup}
                lessonLookup={lessonLookup}
                topicLookup={topicLookup}
                subjectLookup={subjectLookup}
              />
            ) : null}

            {section === 'users' && userView === 'tutors' ? (
              <TutorReportsView
                tutors={tutors}
                selectedTutor={selectedTutor}
                selectedTutorId={selectedTutorReportId}
                onTutorChange={setSelectedTutorReportId}
                selectedTutorLessons={selectedTutorLessons}
                selectedTutorPayments={selectedTutorPayments}
                selectedTutorSubmissions={selectedTutorSubmissions}
              />
            ) : null}
          </div>
        )}
      </main>

      {currentConfig && isEditorOpen ? (
        <div className="modal-backdrop" onClick={closeEditor}>
          <div className="modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="editor-header">
              <div>
                <strong>{editingId ? 'Редактирование записи' : 'Новая запись'}</strong>
                <p>{currentConfig.title}</p>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setFormState({ ...currentConfig.defaultValues })}>
                  <Plus size={14} />
                  <span>Очистить</span>
                </button>
                <button type="button" className="icon-button" onClick={closeEditor} title="Закрыть">
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="form-grid">
              {currentConfig.fields.map((field) => (
                <FieldInput
                  key={field.key}
                  field={field}
                  value={formState[field.key]}
                  onChange={(value) => handleFormFieldChange(field.key, value)}
                />
              ))}
            </div>

            {currentConfig.key === 'payments' ? (
              <div className="payment-preview">
                <article className="detail-card">
                  <p>Выбранное занятие</p>
                  <strong>{selectedPaymentLesson ? `${selectedPaymentLesson.student_name ?? 'Ученик'} — ${selectedPaymentTutor?.full_name ?? selectedPaymentLesson.tutor_name ?? 'Преподаватель'}, ${selectedPaymentLesson.topic_title ?? 'Тема'}, ${formatDate(selectedPaymentLesson.starts_at)}` : 'Сначала выберите преподавателя, предмет, тему и дату занятия'}</strong>
                </article>
                <article className="detail-card">
                  <p>Доход платформы</p>
                  <strong>{formatMoney(paymentPreview.platformFee)}</strong>
                </article>
                <article className="detail-card">
                  <p>Выплата преподавателю</p>
                  <strong>{formatMoney(paymentPreview.tutorPayout)}</strong>
                </article>
                <article className="detail-card">
                  <p>Код транзакции</p>
                  <strong>{editingId ? String(formState.transaction_code || 'Будет сохранён из записи') : paymentPreview.transactionCode}</strong>
                </article>
              </div>
            ) : null}

            <div className="editor-actions">
              <button type="button" className="primary-button" onClick={() => void saveCurrent()} disabled={saving}>
                {saving ? <LoaderCircle size={16} className="spin" /> : <Save size={16} />}
                <span>{editingId ? 'Сохранить изменения' : 'Создать запись'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {currentConfig && isFiltersOpen ? (
        <div className="modal-backdrop" onClick={() => setIsFiltersOpen(false)}>
          <div className="modal-panel modal-panel--compact" onClick={(event) => event.stopPropagation()}>
            <div className="editor-header">
              <div>
                <strong>Фильтры</strong>
                <p>{currentConfig.title}</p>
              </div>
              <button type="button" className="icon-button" onClick={() => setIsFiltersOpen(false)} title="Закрыть">
                <X size={16} />
              </button>
            </div>
            <div className="form-grid">
              {currentConfig.filters?.map((filter) => (
                <FilterControl
                  key={filter.key}
                  filter={filter}
                  value={filters[filter.key] ?? ''}
                  onChange={(value) => setFilters((previous) => ({ ...previous, [filter.key]: value }))}
                />
              ))}
            </div>
            <div className="editor-actions editor-actions--between">
              <button type="button" className="secondary-button" onClick={() => setFilters({})}>
                <span>Сбросить</span>
              </button>
              <button type="button" className="primary-button" onClick={() => setIsFiltersOpen(false)}>
                <span>Применить</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {currentConfig && detailsRow ? (
        <div className="modal-backdrop" onClick={closeDetails}>
          <div className="modal-panel modal-panel--compact" onClick={(event) => event.stopPropagation()}>
            <div className="editor-header">
              <div>
                <strong>Карточка записи</strong>
                <p>{currentConfig.title}</p>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => { closeDetails(); openEdit(detailsRow) }}>
                  <Pencil size={14} />
                  <span>Редактировать</span>
                </button>
                <button type="button" className="icon-button" onClick={closeDetails} title="Закрыть">
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="details-grid">
              {buildDetailEntries(currentConfig, detailsRow).map((entry) => (
                <article key={entry.key} className="detail-card">
                  <p>{entry.label}</p>
                  <strong>{entry.value}</strong>
                </article>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {currentConfig && deleteRow ? (
        <div className="modal-backdrop" onClick={closeDelete}>
          <div className="modal-panel modal-panel--compact" onClick={(event) => event.stopPropagation()}>
            <div className="editor-header">
              <div>
                <strong>Подтвердите удаление</strong>
                <p>Запись будет удалена без возможности восстановления.</p>
              </div>
              <button type="button" className="icon-button" onClick={closeDelete} title="Закрыть">
                <X size={16} />
              </button>
            </div>
            <div className="activity-block">
              <strong>{String(deleteRow.full_name ?? deleteRow.title ?? deleteRow.name ?? `Запись #${deleteRow.id}`)}</strong>
            </div>
            <div className="editor-actions editor-actions--between">
              <button type="button" className="secondary-button" onClick={closeDelete}>Отмена</button>
              <button type="button" className="primary-button button-danger" disabled={saving} onClick={() => void confirmDelete()}>
                <Trash2 size={16} />
                <span>Удалить</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function roleByTableKey(key: TableKey): UserRole | '' {
  if (key === 'students') return 'student'
  if (key === 'tutors') return 'tutor'
  if (key === 'parents') return 'parent'
  if (key === 'admins') return 'admin'
  return ''
}

function renderStatus(value: LessonStatus | AssignmentStatus | PaymentStatus | undefined, kind: 'lesson' | 'assignment' | 'payment') {
  if (!value) return '—'
  if (kind === 'lesson') {
    const tone = value === 'completed' ? 'green' : value === 'scheduled' ? 'blue' : value === 'moved' ? 'yellow' : 'red'
    return <span className={badgeClass(tone)}>{lessonStatusLabels[value] ?? value}</span>
  }
  if (kind === 'assignment') {
    const tone = value === 'checked' ? 'green' : value === 'overdue' ? 'red' : value === 'in_review' ? 'yellow' : 'blue'
    return <span className={badgeClass(tone)}>{assignmentStatusLabels[value] ?? value}</span>
  }
  const tone = value === 'paid' ? 'green' : value === 'pending' ? 'yellow' : value === 'refunded' ? 'blue' : 'red'
  return <span className={badgeClass(tone)}>{paymentStatusLabels[value] ?? value}</span>
}

function joinList(value: unknown) {
  if (!Array.isArray(value) || value.length === 0) return '—'
  return value.join(', ')
}

function stringifyValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join(', ') || '—'
  return String(value)
}

function buildSearchValue(row: RowRecord) {
  return Object.values(row)
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value) => value !== null && value !== undefined)
    .map((value) => String(value).toLocaleLowerCase('ru-RU'))
    .join(' ')
}

function extractErrorMessage(error: unknown) {
  if (!(error instanceof Error)) return 'Неизвестная ошибка'
  try {
    const parsed = JSON.parse(error.message)
    if (Array.isArray(parsed.detail)) {
      return parsed.detail
        .map((item: { loc?: Array<string | number>; msg?: string }) => {
          const field = item.loc?.[item.loc.length - 1]
          return field ? `${String(field)}: ${item.msg ?? 'Ошибка'}` : item.msg ?? 'Ошибка'
        })
        .join('; ')
    }
    return parsed.detail ?? error.message
  } catch {
    return error.message
  }
}

function isWithinRange(value: string | null | undefined, startIso: string | null, endIso: string | null) {
  if (!value) return false
  const timestamp = new Date(value).getTime()
  if (startIso && timestamp < new Date(startIso).getTime()) return false
  if (endIso && timestamp > new Date(endIso).getTime()) return false
  return true
}

function buildDetailEntries(config: ResourceConfig, row: RowRecord) {
  const labels = new Map<string, string>()
  config.columns.forEach((column) => labels.set(column.key, column.label))
  config.fields.forEach((field) => labels.set(field.key, field.label))
  const keys = ['id', ...config.columns.map((column) => column.key), ...config.fields.map((field) => field.key), 'created_at', 'lesson_starts_at']
  const entries = []
  for (const key of keys) {
    const rawValue = row[key]
    if (rawValue === null || rawValue === undefined || rawValue === '') continue
    let value = Array.isArray(rawValue) ? rawValue.join(', ') : String(rawValue)
    if (['amount', 'platform_fee', 'tutor_payout', 'lesson_price'].includes(key)) value = formatMoney(Number(rawValue))
    if (isDateKey(key)) value = formatDate(String(rawValue))
    if (key === 'role') value = roleLabels[String(rawValue)] ?? String(rawValue)
    if (key === 'status') {
      value = lessonStatusLabels[String(rawValue)] ?? assignmentStatusLabels[String(rawValue)] ?? paymentStatusLabels[String(rawValue)] ?? String(rawValue)
    }
    if (key === 'lesson_format_preference' || key === 'format') value = lessonFormatLabels[String(rawValue)] ?? String(rawValue)
    if (typeof rawValue === 'boolean') value = rawValue ? 'Да' : 'Нет'
    entries.push({ key, label: labels.get(key) ?? key, value })
  }
  return entries
}

function DashboardView({
  summary,
}: {
  summary: {
    studentsCount: number
    tutorsCount: number
    parentsCount: number
    subjectCount: number
    lessonsThisMonth: number
    upcomingLessons: LessonRecord[]
    incomeThisMonth: number
    totalDebt: number
    popularSubjects: Array<{ subject_name: string; lesson_count: number }>
  }
}) {
  return (
    <>
      <section className="hero-panel">
        <div>
          <p className="eyebrow">РепетиторПро</p>
          <h1>Краткий дашборд платформы</h1>
          <p className="hero-copy">На главной остаётся только оперативная сводка. Подробные отчёты вынесены в профильные разделы.</p>
        </div>
        <div className="hero-grid">
          <StatCard icon={Users} label="Ученики" value={summary.studentsCount} tone="blue" />
          <StatCard icon={GraduationCap} label="Репетиторы" value={summary.tutorsCount} tone="green" />
          <StatCard icon={ShieldCheck} label="Родители" value={summary.parentsCount} tone="yellow" />
          <StatCard icon={BookOpen} label="Предметы" value={summary.subjectCount} tone="blue" />
        </div>
      </section>

      <section className="metrics-grid">
        <MetricPanel title="Занятия за месяц" value={String(summary.lessonsThisMonth)} />
        <MetricPanel title="Доход платформы за месяц" value={formatMoney(summary.incomeThisMonth)} />
      </section>

      <section className="activity-band">
        <div className="activity-block">
          <h2>Ближайшие занятия</h2>
          {summary.upcomingLessons.length ? (
            <ul className="activity-list">
              {summary.upcomingLessons.map((lesson) => (
                <li key={lesson.id}>
                  <strong>{lesson.student_name}</strong> — {lesson.tutor_name}, {formatDate(lesson.starts_at)}
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state">Ближайших занятий нет</div>
          )}
        </div>
        <div className="activity-block activity-block--dark">
          <h2>Задолженности</h2>
          <p>Суммарная задолженность по неоплаченным занятиям.</p>
          <strong className="dashboard-highlight">{formatMoney(summary.totalDebt)}</strong>
        </div>
      </section>

      <section className="activity-band">
        <div className="activity-block">
          <h2>Популярные предметы</h2>
          <div className="details-grid">
            {summary.popularSubjects.length ? summary.popularSubjects.map((subject) => (
              <article key={subject.subject_name} className="detail-card">
                <p>{subject.subject_name}</p>
                <strong>{subject.lesson_count} занятий</strong>
              </article>
            )) : <div className="empty-state">Данных пока нет</div>}
          </div>
        </div>
      </section>
    </>
  )
}

function StudentReportsView({
  students,
  subjects,
  payments,
  unpaidLessons,
  selectedStudent,
  selectedStudentId,
  onStudentChange,
  selectedSubject,
  onSubjectChange,
  selectedStudentLessons,
  selectedStudentPayments,
  selectedStudentSubmissions,
  assignmentLookup,
  lessonLookup,
  topicLookup,
  subjectLookup,
}: {
  students: UserRecord[]
  subjects: string[]
  payments: PaymentRecord[]
  unpaidLessons: LessonRecord[]
  selectedStudent: UserRecord | null
  selectedStudentId: string
  onStudentChange: (value: string) => void
  selectedSubject: string
  onSubjectChange: (value: string) => void
  selectedStudentLessons: LessonRecord[]
  selectedStudentPayments: PaymentRecord[]
  selectedStudentSubmissions: SubmissionRecord[]
  assignmentLookup: Map<number, AssignmentRecord>
  lessonLookup: Map<number, LessonRecord>
  topicLookup: Map<number, TopicRecord>
  subjectLookup: Map<number, SubjectRecord>
}) {
  const lessonSubjectName = (lesson: LessonRecord) => {
    const topic = topicLookup.get(lesson.topic_id)
    const subject = topic ? subjectLookup.get(topic.subject_id) : null
    return subject?.name ?? ''
  }
  const submissionSubjectName = (submission: SubmissionRecord) => {
    const assignment = assignmentLookup.get(submission.assignment_id)
    const lesson = assignment ? lessonLookup.get(assignment.lesson_id) : null
    return lesson ? lessonSubjectName(lesson) : ''
  }
  const filteredLessons = selectedSubject
    ? selectedStudentLessons.filter((lesson) => lessonSubjectName(lesson) === selectedSubject)
    : selectedStudentLessons
  const filteredLessonIds = new Set(filteredLessons.map((lesson) => lesson.id))
  const filteredPayments = selectedSubject
    ? selectedStudentPayments.filter((payment) => filteredLessonIds.has(payment.lesson_id))
    : selectedStudentPayments
  const filteredSubmissions = selectedSubject
    ? selectedStudentSubmissions.filter((submission) => submissionSubjectName(submission) === selectedSubject)
    : selectedStudentSubmissions
  const attendance = filteredLessons.length
    ? (filteredLessons.filter((lesson) => lesson.status === 'completed').length / filteredLessons.length) * 100
    : 0
  const averageScorePercent = filteredSubmissions.length
    ? filteredSubmissions.reduce((sum, submission) => {
        const assignment = assignmentLookup.get(submission.assignment_id)
        const maxScore = Number(assignment?.max_score ?? 0)
        return maxScore ? sum + (Number(submission.score ?? 0) / maxScore) * 100 : sum
      }, 0) / filteredSubmissions.length
    : 0
  const studentDebts = unpaidLessons
    .filter((lesson) => selectedStudent && lesson.student_id === selectedStudent.id)
    .filter((lesson) => !selectedSubject || lessonSubjectName(lesson) === selectedSubject)
  const contextHint = selectedSubject ? `${selectedStudent?.full_name ?? 'Ученик'} · ${selectedSubject}` : selectedStudent?.full_name
  const emptyByContext = selectedSubject
    ? `Нет результатов для ученика ${selectedStudent?.full_name ?? ''} по предмету ${selectedSubject}`
    : 'Данных по выбранному ученику нет'

  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Ученик</span>
          <select value={selectedStudentId} onChange={(event) => onStudentChange(event.target.value)}>
            <option value="">Выбрать ученика</option>
            {students.map((student) => <option key={student.id} value={String(student.id)}>{student.full_name}</option>)}
          </select>
        </label>
        <label className="field field--compact">
          <span>Предмет</span>
          <select value={selectedSubject} onChange={(event) => onSubjectChange(event.target.value)}>
            <option value="">Все предметы ученика</option>
            {subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </select>
        </label>
      </div>

      {!selectedStudent ? (
        <div className="empty-state">Выберите ученика, чтобы посмотреть оценки, посещаемость, занятия и оплаты.</div>
      ) : (
        <>
          <div className="analytics-kpis">
            <KpiCard title="Средний результат" value={`${formatNumber(averageScorePercent)}%`} hint={`По шкале от максимального балла, оценок: ${filteredSubmissions.length}`} />
            <KpiCard title="Посещаемость" value={`${formatNumber(attendance)}%`} hint={`Занятий: ${filteredLessons.length}`} />
            <KpiCard title="Оплачено" value={formatMoney(filteredPayments.filter((payment) => payment.status === 'paid').reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0))} hint={`Платежей: ${filteredPayments.length}`} />
            <KpiCard title="Задолженность" value={formatMoney(studentDebts.reduce((sum, lesson) => sum + Number(payments.find((payment) => payment.lesson_id === lesson.id)?.amount ?? 0), 0))} hint={`Неоплаченных занятий: ${studentDebts.length}`} />
          </div>

          <div className="analytics-grid">
            <SimpleListCard title={`Оценки: ${contextHint}`} items={filteredSubmissions.map((submission) => {
              const assignment = assignmentLookup.get(submission.assignment_id)
              return `${submission.assignment_title ?? 'Задание'} — ${formatNumber(submission.score ?? 0)} из ${formatNumber(Number(assignment?.max_score ?? 0))}`
            })} emptyLabel={emptyByContext} />
            <SimpleListCard title={`Занятия: ${contextHint}`} items={filteredLessons.map((lesson) => `${lesson.topic_title ?? 'Тема'} — ${formatDate(lesson.starts_at)}`)} emptyLabel={emptyByContext} />
          </div>
        </>
      )}
    </section>
  )
}

function TutorReportsView({
  tutors,
  selectedTutor,
  selectedTutorId,
  onTutorChange,
  selectedTutorLessons,
  selectedTutorPayments,
  selectedTutorSubmissions,
}: {
  tutors: UserRecord[]
  selectedTutor: UserRecord | null
  selectedTutorId: string
  onTutorChange: (value: string) => void
  selectedTutorLessons: LessonRecord[]
  selectedTutorPayments: PaymentRecord[]
  selectedTutorSubmissions: SubmissionRecord[]
}) {
  const averageScore = selectedTutorSubmissions.length
    ? selectedTutorSubmissions.reduce((sum, submission) => sum + Number(submission.score ?? 0), 0) / selectedTutorSubmissions.length
    : 0
  const students = [...new Set(selectedTutorLessons.map((lesson) => lesson.student_name).filter(Boolean))] as string[]
  const emptyForTutor = selectedTutor ? `Нет результатов для преподавателя ${selectedTutor.full_name}` : 'Выберите преподавателя'
  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Репетитор</span>
          <select value={selectedTutorId} onChange={(event) => onTutorChange(event.target.value)}>
            <option value="">Выбрать репетитора</option>
            {tutors.map((tutor) => <option key={tutor.id} value={String(tutor.id)}>{tutor.full_name}</option>)}
          </select>
        </label>
      </div>
      {!selectedTutor ? (
        <div className="empty-state">Выберите репетитора, чтобы посмотреть учеников, расписание и доход.</div>
      ) : (
        <>
          <div className="analytics-kpis">
            <KpiCard title="Учеников" value={String(students.length)} hint="Уникальные ученики" />
            <KpiCard title="Проведено занятий" value={String(selectedTutorLessons.filter((lesson) => lesson.status === 'completed').length)} hint={`Всего записей: ${selectedTutorLessons.length}`} />
            <KpiCard title="Получено оплат" value={formatMoney(selectedTutorPayments.filter((payment) => payment.status === 'paid').reduce((sum, payment) => sum + Number(payment.tutor_payout ?? 0), 0))} hint="Включая предоплаты за будущие занятия" />
            <KpiCard title="Средняя оценка учеников" value={formatNumber(averageScore)} hint={`Оценок: ${selectedTutorSubmissions.length}`} />
          </div>

          <div className="analytics-grid">
            <SimpleListCard title={`Список учеников: ${selectedTutor.full_name}`} items={students} emptyLabel={emptyForTutor} />
            <SimpleListCard title={`Расписание: ${selectedTutor.full_name}`} items={selectedTutorLessons.map((lesson) => `${lesson.student_name} — ${formatDate(lesson.starts_at)}`)} emptyLabel={emptyForTutor} />
          </div>
        </>
      )}
    </section>
  )
}

function PaymentsReportsView({
  reportPeriodStart,
  reportPeriodEnd,
  onPeriodStartChange,
  onPeriodEndChange,
  studentOptions,
  tutorOptions,
  selectedStudentReportId,
  selectedTutorReportId,
  onStudentChange,
  onTutorChange,
  summary,
  studentsWithDebts,
  unpaidLessons,
}: {
  reportPeriodStart: string
  reportPeriodEnd: string
  onPeriodStartChange: (value: string) => void
  onPeriodEndChange: (value: string) => void
  studentOptions: Option[]
  tutorOptions: Option[]
  selectedStudentReportId: string
  selectedTutorReportId: string
  onStudentChange: (value: string) => void
  onTutorChange: (value: string) => void
  summary: {
    totalPlatformIncome: number
    periodPlatformIncome: number
    selectedStudentIncome: number
    selectedTutorIncome: number
    selectedTutorPlatformIncome: number
    paidLessonsCount: number
    unpaidLessonsCount: number
    averageCheck: number
    selectedTutorAverage: number
    selectedStudentAverage: number
    selectedStudentPaidCount: number
    selectedTutorPaidCount: number
    selectedStudentUnpaidCount: number
    selectedTutorUnpaidCount: number
  }
  studentsWithDebts: Array<{ student_id: number; student_name: string; unpaid_count: number; debt_amount: number }>
  unpaidLessons: LessonRecord[]
}) {
  const mode: 'general' | 'student' | 'tutor' =
    selectedTutorReportId ? 'tutor' : selectedStudentReportId ? 'student' : 'general'
  const selectedStudentName = studentOptions.find((option) => String(option.value) === selectedStudentReportId)?.label
  const selectedTutorName = tutorOptions.find((option) => String(option.value) === selectedTutorReportId)?.label
  const scopedRecordsCount = mode === 'student'
    ? summary.selectedStudentPaidCount + summary.selectedStudentUnpaidCount
    : mode === 'tutor'
      ? summary.selectedTutorPaidCount + summary.selectedTutorUnpaidCount
      : summary.paidLessonsCount + summary.unpaidLessonsCount
  const emptyContext = mode === 'student'
    ? `Нет результатов по оплатам для ученика ${selectedStudentName ?? ''} за выбранный период`
    : mode === 'tutor'
      ? `Нет результатов по оплатам для преподавателя ${selectedTutorName ?? ''} за выбранный период`
      : 'Нет оплат и задолженностей за выбранный период'

  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Период с</span>
          <input type="date" value={reportPeriodStart} onChange={(event) => onPeriodStartChange(event.target.value)} />
        </label>
        <label className="field field--compact">
          <span>Период по</span>
          <input type="date" value={reportPeriodEnd} onChange={(event) => onPeriodEndChange(event.target.value)} />
        </label>
        <label className="field field--compact">
          <span>Ученик</span>
          <select value={selectedStudentReportId} onChange={(event) => onStudentChange(event.target.value)}>
            <option value="">Все ученики</option>
            {studentOptions.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
          </select>
        </label>
        <label className="field field--compact">
          <span>Преподаватель</span>
          <select value={selectedTutorReportId} onChange={(event) => onTutorChange(event.target.value)}>
            <option value="">Все преподаватели</option>
            {tutorOptions.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
          </select>
        </label>
      </div>
      {mode === 'general' ? (
        <div className="analytics-kpis">
          <KpiCard title="Общий доход платформы" value={formatMoney(summary.totalPlatformIncome)} hint="Сумма комиссий по всем оплаченным занятиям" />
          <KpiCard title="Доход за период" value={formatMoney(summary.periodPlatformIncome)} hint="Комиссия платформы за выбранный диапазон" />
          <KpiCard title="Оплаченных занятий" value={String(summary.paidLessonsCount)} hint="Количество успешных оплат" />
          <KpiCard title="Средний чек" value={formatMoney(summary.averageCheck)} hint="Среднее по успешным оплатам" />
        </div>
      ) : null}
      {mode === 'student' ? (
        <div className="analytics-kpis">
          <KpiCard title="Расход ученика" value={formatMoney(summary.selectedStudentIncome)} hint="Все успешные оплаты ученика" />
          <KpiCard title="Средний чек ученика" value={formatMoney(summary.selectedStudentAverage)} hint="Среднее по его оплатам" />
          <KpiCard title="Оплаченных занятий ученика" value={String(summary.selectedStudentPaidCount)} hint="Только по выбранному ученику" />
          <KpiCard title="Неоплаченных занятий ученика" value={String(summary.selectedStudentUnpaidCount)} hint="Только по выбранному ученику" />
        </div>
      ) : null}
      {mode === 'tutor' ? (
        <div className="analytics-kpis">
          <KpiCard title="Доход преподавателя" value={formatMoney(summary.selectedTutorIncome)} hint="Все его выплаты" />
          <KpiCard title="Средняя выплата" value={formatMoney(summary.selectedTutorAverage)} hint="Среднее по оплаченным занятиям" />
          <KpiCard title="Оплаченных занятий преподавателя" value={String(summary.selectedTutorPaidCount)} hint="Только по выбранному преподавателю" />
          <KpiCard title="Доход платформы по его занятиям" value={formatMoney(summary.selectedTutorPlatformIncome)} hint="Сумма комиссий по его оплатам" />
        </div>
      ) : null}
      <div className="analytics-kpis">
        <KpiCard title={mode === 'student' ? 'Неоплаченных занятий ученика' : mode === 'tutor' ? 'Неоплаченных занятий преподавателя' : 'Неоплаченных занятий'} value={String(mode === 'student' ? summary.selectedStudentUnpaidCount : mode === 'tutor' ? summary.selectedTutorUnpaidCount : summary.unpaidLessonsCount)} hint={mode === 'general' ? 'Ожидают оплаты или не созданы' : 'По выбранному фильтру'} />
        <KpiCard title="Ученики с долгами" value={String(studentsWithDebts.length)} hint={`Неоплаченных уроков: ${unpaidLessons.length}`} />
        {mode !== 'general' ? <KpiCard title="Доход за период" value={formatMoney(summary.periodPlatformIncome)} hint="За выбранный диапазон" /> : null}
      </div>
      {!scopedRecordsCount ? <div className="empty-state">{emptyContext}</div> : null}
    </section>
  )
}

function PaymentsDebtsView({
  studentsWithDebts,
  unpaidLessons,
}: {
  studentsWithDebts: Array<{ student_id: number; student_name: string; unpaid_count: number; debt_amount: number }>
  unpaidLessons: LessonRecord[]
}) {
  return (
    <section className="reports-shell">
      <div className="analytics-grid">
        <div className="activity-block">
          <h2>Ученики с задолженностями</h2>
          {studentsWithDebts.length ? (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr><th>Ученик</th><th>Неоплаченных занятий</th><th>Сумма долга</th></tr>
                </thead>
                <tbody>
                  {studentsWithDebts.map((item) => (
                    <tr key={item.student_id}>
                      <td>{item.student_name}</td>
                      <td>{item.unpaid_count}</td>
                      <td>{formatMoney(item.debt_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="empty-state">Нет учеников с задолженностями</div>}
        </div>
        <div className="activity-block">
          <h2>Список неоплаченных занятий</h2>
          {unpaidLessons.length ? (
            <ul className="activity-list">
              {unpaidLessons.slice(0, 20).map((lesson) => (
                <li key={lesson.id}>{lesson.student_name} — {lesson.tutor_name}, {formatDate(lesson.starts_at)}</li>
              ))}
            </ul>
          ) : <div className="empty-state">Нет неоплаченных занятий</div>}
        </div>
      </div>
    </section>
  )
}

function PaymentsIncomeView({
  rows,
  sortDirection,
  onSortChange,
}: {
  rows: Array<{ tutor_id: number; tutor_name: string; lessons_count: number; paid_lessons: number; income: number; platform_fee: number }>
  sortDirection: 'desc' | 'asc'
  onSortChange: (value: 'desc' | 'asc') => void
}) {
  const sortedRows = [...rows].sort((left, right) => (sortDirection === 'desc' ? right.income - left.income : left.income - right.income))
  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Сортировка по доходу</span>
          <select value={sortDirection} onChange={(event) => onSortChange(event.target.value as 'desc' | 'asc')}>
            <option value="desc">Сначала наибольший доход</option>
            <option value="asc">Сначала наименьший доход</option>
          </select>
        </label>
      </div>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Преподаватель</th><th>Всего занятий</th><th>Оплачено</th><th>Доход преподавателя</th><th>Доход платформы</th></tr>
          </thead>
          <tbody>
            {sortedRows.length ? sortedRows.map((row) => (
              <tr key={row.tutor_id}>
                <td>{row.tutor_name}</td>
                <td>{row.lessons_count}</td>
                <td>{row.paid_lessons}</td>
                <td>{formatMoney(row.income)}</td>
                <td>{formatMoney(row.platform_fee)}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan={5}><div className="empty-state">Нет результатов по доходам преподавателей</div></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function SubjectsReportsView({
  rows,
  selectedSubject,
  onSubjectChange,
}: {
  rows: Array<{ subject_name: string; tutors_count: number; students_count: number; lesson_count: number; income: number; average_price: number }>
  selectedSubject: string
  onSubjectChange: (value: string) => void
}) {
  const current = selectedSubject ? rows.find((row) => row.subject_name === selectedSubject) : rows[0]
  const emptyLabel = selectedSubject ? `Нет результатов по предмету ${selectedSubject}` : 'Недостаточно данных по предметам'
  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Предмет</span>
          <select value={selectedSubject || current?.subject_name || ''} onChange={(event) => onSubjectChange(event.target.value)}>
            {rows.map((row) => <option key={row.subject_name} value={row.subject_name}>{row.subject_name}</option>)}
          </select>
        </label>
      </div>
      {current ? (
        <div className="analytics-kpis">
          <KpiCard title="Количество учеников" value={String(current.students_count)} hint={current.subject_name} />
          <KpiCard title="Количество репетиторов" value={String(current.tutors_count)} hint={current.subject_name} />
          <KpiCard title="Средняя стоимость занятия" value={current.average_price ? formatMoney(current.average_price) : 'Нет данных'} hint={current.subject_name} />
          <KpiCard title="Доход по предмету" value={formatMoney(current.income)} hint={`Самый популярный: ${rows[0]?.subject_name ?? '—'}`} />
        </div>
      ) : <div className="empty-state">{emptyLabel}</div>}
    </section>
  )
}

function LessonsReportsView({
  lessonsInPeriod,
  periodStart,
  periodEnd,
  onPeriodStartChange,
  onPeriodEndChange,
  studentOptions,
  tutorOptions,
  selectedStudentId,
  selectedTutorId,
  onStudentChange,
  onTutorChange,
}: {
  lessonsInPeriod: LessonRecord[]
  periodStart: string
  periodEnd: string
  onPeriodStartChange: (value: string) => void
  onPeriodEndChange: (value: string) => void
  studentOptions: Option[]
  tutorOptions: Option[]
  selectedStudentId: string
  selectedTutorId: string
  onStudentChange: (value: string) => void
  onTutorChange: (value: string) => void
}) {
  const selectedStudentName = studentOptions.find((option) => String(option.value) === selectedStudentId)?.label
  const selectedTutorName = tutorOptions.find((option) => String(option.value) === selectedTutorId)?.label
  const visibleLessons = lessonsInPeriod.filter((lesson) => {
    const studentMatches = !selectedStudentId || String(lesson.student_id) === selectedStudentId
    const tutorMatches = !selectedTutorId || String(lesson.tutor_id) === selectedTutorId
    return studentMatches && tutorMatches
  })
  const canceled = visibleLessons.filter((lesson) => lesson.status === 'canceled').length
  const completed = visibleLessons.filter((lesson) => lesson.status === 'completed').length
  const upcoming = visibleLessons.filter((lesson) => new Date(lesson.starts_at) >= new Date() && lesson.status !== 'canceled').slice(0, 10)
  const reportContext = selectedStudentId && selectedTutorId
    ? `${selectedStudentName} у ${selectedTutorName}`
    : selectedStudentId
      ? selectedStudentName
      : selectedTutorId
        ? selectedTutorName
        : 'всем занятиям'
  const emptyContext = selectedStudentId && selectedTutorId
    ? `Нет занятий для ученика ${selectedStudentName ?? ''} у преподавателя ${selectedTutorName ?? ''} за выбранный период`
    : selectedStudentId
      ? `Нет занятий для ученика ${selectedStudentName ?? ''} за выбранный период`
      : selectedTutorId
        ? `Нет занятий у преподавателя ${selectedTutorName ?? ''} за выбранный период`
        : 'Нет занятий за выбранный период'

  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Период с</span>
          <input type="date" value={periodStart} onChange={(event) => onPeriodStartChange(event.target.value)} />
        </label>
        <label className="field field--compact">
          <span>Период по</span>
          <input type="date" value={periodEnd} onChange={(event) => onPeriodEndChange(event.target.value)} />
        </label>
        <label className="field field--compact">
          <span>Ученик</span>
          <select value={selectedStudentId} onChange={(event) => onStudentChange(event.target.value)}>
            <option value="">Все ученики</option>
            {studentOptions.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
          </select>
        </label>
        <label className="field field--compact">
          <span>Репетитор</span>
          <select value={selectedTutorId} onChange={(event) => onTutorChange(event.target.value)}>
            <option value="">Все преподаватели</option>
            {tutorOptions.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
          </select>
        </label>
      </div>
      <div className="analytics-kpis">
        <KpiCard title="Занятия за период" value={String(visibleLessons.length)} hint={`По фильтру: ${reportContext ?? 'все'}`} />
        <KpiCard title="Проведённые занятия" value={String(completed)} hint="Только по выбранному фильтру" />
        <KpiCard title="Отменённые занятия" value={String(canceled)} hint="Только по выбранному фильтру" />
        <KpiCard title="Ближайшие занятия" value={String(upcoming.length)} hint="Только по выбранному фильтру" />
      </div>
      <div className="analytics-grid">
        <SimpleListCard
          title={`Занятия: ${reportContext ?? 'все'}`}
          items={visibleLessons.slice(0, 12).map((lesson) => `${lesson.student_name} — ${lesson.tutor_name}, ${lesson.topic_title ?? 'Тема'}, ${formatDate(lesson.starts_at)}`)}
          emptyLabel={emptyContext}
        />
        <SimpleListCard title="Ближайшие занятия" items={upcoming.map((lesson) => `${lesson.student_name} — ${lesson.tutor_name}, ${formatDate(lesson.starts_at)}`)} emptyLabel={emptyContext} />
      </div>
    </section>
  )
}

function GradesReportsView({
  students,
  subjects,
  submissions,
  assignmentLookup,
  lessonLookup,
  topicLookup,
  subjectLookup,
  selectedStudent,
  selectedStudentId,
  onStudentChange,
  selectedSubject,
  onSubjectChange,
}: {
  students: UserRecord[]
  subjects: string[]
  submissions: SubmissionRecord[]
  assignmentLookup: Map<number, AssignmentRecord>
  lessonLookup: Map<number, LessonRecord>
  topicLookup: Map<number, TopicRecord>
  subjectLookup: Map<number, SubjectRecord>
  selectedStudent: UserRecord | null
  selectedStudentId: string
  onStudentChange: (value: string) => void
  selectedSubject: string
  onSubjectChange: (value: string) => void
}) {
  const getSubmissionSubjectName = (item: SubmissionRecord) => {
    const assignment = assignmentLookup.get(item.assignment_id)
    const lesson = assignment ? lessonLookup.get(assignment.lesson_id) : null
    const topic = lesson ? topicLookup.get(lesson.topic_id) : null
    const subject = topic ? subjectLookup.get(topic.subject_id) : null
    return subject?.name ?? ''
  }
  const scorePercent = (item: SubmissionRecord) => {
    const assignment = assignmentLookup.get(item.assignment_id)
    const maxScore = Number(assignment?.max_score ?? 0)
    return maxScore ? (Number(item.score ?? 0) / maxScore) * 100 : null
  }
  const averagePercent = (items: SubmissionRecord[]) => {
    const percents = items.map(scorePercent).filter((value): value is number => value !== null)
    return percents.length ? percents.reduce((sum, value) => sum + value, 0) / percents.length : 0
  }
  const gradedSubmissions = submissions.filter((item) => item.score !== null && item.score !== undefined)
  const studentScores = selectedStudent ? gradedSubmissions.filter((item) => item.student_name === selectedStudent.full_name) : gradedSubmissions
  const subjectScores = selectedSubject ? gradedSubmissions.filter((item) => getSubmissionSubjectName(item) === selectedSubject) : gradedSubmissions
  const scopedScores = gradedSubmissions.filter((item) => {
    const studentMatches = !selectedStudent || item.student_name === selectedStudent.full_name
    const subjectMatches = !selectedSubject || getSubmissionSubjectName(item) === selectedSubject
    return studentMatches && subjectMatches
  })
  const scopedAveragePercent = averagePercent(scopedScores)
  const bestScopedScore = scopedScores
    .map((item) => ({ item, percent: scorePercent(item) ?? 0 }))
    .sort((left, right) => right.percent - left.percent)[0]
  const groupedByStudent = new Map<string, number[]>()
  for (const item of subjectScores) {
    const key = item.student_name ?? 'Ученик'
    const percent = scorePercent(item)
    if (percent === null) continue
    const list = groupedByStudent.get(key) ?? []
    list.push(percent)
    groupedByStudent.set(key, list)
  }
  const averages = [...groupedByStudent.entries()].map(([studentName, scores]) => ({
    studentName,
    average: scores.reduce((sum, score) => sum + score, 0) / scores.length,
  }))
  const lowPerformers = averages.filter((item) => item.average < 60).sort((left, right) => left.average - right.average)
  const bestStudents = averages.sort((left, right) => right.average - left.average).slice(0, 5)
  const studentAverageBySubject = selectedStudent
    ? [...new Map(
        subjects.map((subject) => {
          const scores = studentScores.filter((item) => {
            const assignment = assignmentLookup.get(item.assignment_id)
            const lesson = assignment ? lessonLookup.get(assignment.lesson_id) : null
            const topic = lesson ? topicLookup.get(lesson.topic_id) : null
            const itemSubject = topic ? subjectLookup.get(topic.subject_id) : null
            return itemSubject?.name === subject
          })
          const average = scores.length
            ? averagePercent(scores)
            : 0
          return [subject, average] as const
        }),
      )].filter(([, average]) => average > 0)
    : []
  const reportContext = selectedStudent && selectedSubject
    ? `${selectedStudent.full_name} по предмету ${selectedSubject}`
    : selectedStudent
      ? selectedStudent.full_name
      : selectedSubject
        ? `предмет ${selectedSubject}`
        : 'все оценки'
  const emptyContext = selectedStudent && selectedSubject
    ? `Нет результатов для ученика ${selectedStudent.full_name} по предмету ${selectedSubject}`
    : selectedStudent
      ? `Нет результатов для ученика ${selectedStudent.full_name}`
      : selectedSubject
        ? `Нет результатов по предмету ${selectedSubject}`
        : 'Оценок пока нет'
  const isPersonalSubjectReport = Boolean(selectedStudent && selectedSubject)

  return (
    <section className="reports-shell">
      <div className="filters-bar">
        <label className="field field--compact">
          <span>Ученик</span>
          <select value={selectedStudentId} onChange={(event) => onStudentChange(event.target.value)}>
            <option value="">Все ученики</option>
            {students.map((student) => <option key={student.id} value={String(student.id)}>{student.full_name}</option>)}
          </select>
        </label>
        <label className="field field--compact">
          <span>Предмет</span>
          <select value={selectedSubject} onChange={(event) => onSubjectChange(event.target.value)}>
            <option value="">Все предметы</option>
            {subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </select>
        </label>
      </div>
      <div className="analytics-kpis">
        <KpiCard title="Средний результат" value={`${formatNumber(scopedAveragePercent)}%`} hint={`По шкале от максимального балла: ${reportContext}`} />
        <KpiCard title="Количество оценок" value={String(scopedScores.length)} hint="Только по выбранным фильтрам" />
        <KpiCard title="Лучший результат" value={bestScopedScore ? `${formatNumber(bestScopedScore.percent)}%` : '—'} hint={bestScopedScore?.item.assignment_title ?? emptyContext} />
        {!isPersonalSubjectReport ? <KpiCard title="Ученики с низкой средней" value={String(lowPerformers.length)} hint={selectedSubject ? `Ниже 60% по предмету ${selectedSubject}` : 'Ниже 60% по всем предметам'} /> : null}
      </div>
      <div className="analytics-grid">
        <SimpleListCard title={`Динамика оценок: ${reportContext}`} items={scopedScores.map((item) => {
          const assignment = assignmentLookup.get(item.assignment_id)
          const maxScore = Number(assignment?.max_score ?? 0)
          const subjectName = getSubmissionSubjectName(item)
          return `${subjectName || 'Предмет'} · ${item.assignment_title ?? 'Задание'} — ${formatNumber(item.score ?? 0)} из ${formatNumber(maxScore)} (${formatShortDate(item.checked_at ?? item.submitted_at)})`
        })} emptyLabel={emptyContext} />
        <SimpleListCard title="Средние по предметам ученика" items={studentAverageBySubject.map(([subject, average]) => `${subject} — ${formatNumber(average)}% от максимума`)} emptyLabel={selectedStudent ? `Нет результатов для ученика ${selectedStudent.full_name}` : 'Выберите ученика'} />
      </div>
      {!isPersonalSubjectReport ? (
        <div className="analytics-grid">
          <SimpleListCard title={selectedSubject ? `Ученики с низкой средней: ${selectedSubject}` : 'Ученики с низкой средней'} items={lowPerformers.map((item) => `${item.studentName} — ${formatNumber(item.average)}%`)} emptyLabel="Таких учеников нет" />
          <SimpleListCard title={selectedSubject ? `Лучшие ученики: ${selectedSubject}` : 'Лучшие ученики'} items={bestStudents.map((item) => `${item.studentName} — ${formatNumber(item.average)}%`)} emptyLabel="Недостаточно данных" />
        </div>
      ) : null}
    </section>
  )
}

function SectionTabs({
  tabs,
  current,
  onChange,
}: {
  tabs: Array<{ key: string; label: string }>
  current: string
  onChange: (value: string) => void
}) {
  return (
    <div className="section-tabs">
      {tabs.map((tab) => (
        <button key={tab.key} type="button" className={`section-tab ${tab.key === current ? 'section-tab--active' : ''}`} onClick={() => onChange(tab.key)}>
          {tab.label}
        </button>
      ))}
    </div>
  )
}

function FilterControl({
  filter,
  value,
  onChange,
}: {
  filter: FilterConfig
  value: string
  onChange: (value: string) => void
}) {
  if (filter.type === 'datetime-local') {
    return (
      <label className="field">
        <span>{filter.label}</span>
        <input type="datetime-local" value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
    )
  }

  return (
    <label className="filter-select">
      <Filter size={14} />
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {filter.options?.map((option) => (
          <option key={`${filter.key}-${option.value}`} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldConfig
  value: unknown
  onChange: (value: unknown) => void
}) {
  if (field.type === 'textarea') {
    return (
      <label className="field">
        <span>{field.label}</span>
        <textarea value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} placeholder={field.placeholder} />
      </label>
    )
  }

  if (field.type === 'select') {
    return (
      <label className="field">
        <span>{field.label}</span>
        <select value={String(value ?? '')} onChange={(event) => onChange(event.target.value)}>
          <option value="">Выбрать</option>
          {field.options?.map((option) => <option key={`${field.key}-${option.value}`} value={String(option.value)}>{option.label}</option>)}
        </select>
      </label>
    )
  }

  if (field.type === 'multiselect') {
    const selectedValues = Array.isArray(value) ? value.map((item) => String(item)) : []
    return (
      <label className="field">
        <span>{field.label}</span>
        <select
          multiple
          className="multiselect-native"
          value={selectedValues}
          onChange={(event) => {
            const next = Array.from(event.target.selectedOptions).map((option) => option.value)
            onChange(next.map((item) => (/^\d+$/.test(item) ? Number(item) : item)))
          }}
        >
          {field.options?.map((option) => (
            <option key={`${field.key}-${option.value}`} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  if (field.type === 'checkbox') {
    return (
      <label className="checkbox-field">
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
        <span>{field.label}</span>
      </label>
    )
  }

  return (
    <label className="field">
      <span>{field.label}</span>
      <input type={field.type} value={value === null || value === undefined ? '' : String(value)} onChange={(event) => onChange(event.target.value)} placeholder={field.placeholder} />
    </label>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users
  label: string
  value: number
  tone: 'blue' | 'green' | 'yellow' | 'red'
}) {
  return (
    <article className={`stat-card stat-card--${tone}`}>
      <div className="stat-card__icon">
        <Icon size={18} />
      </div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </article>
  )
}

function MetricPanel({ title, value }: { title: string; value: string }) {
  return (
    <article className="metric-panel">
      <p>{title}</p>
      <strong>{value}</strong>
    </article>
  )
}

function KpiCard({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <article className="kpi-card">
      <p>{title}</p>
      <strong>{value}</strong>
      <span>{hint}</span>
    </article>
  )
}

function SimpleListCard({ title, items, emptyLabel }: { title: string; items: string[]; emptyLabel: string }) {
  return (
    <div className="activity-block">
      <h2>{title}</h2>
      {items.length ? <ul className="activity-list">{items.map((item) => <li key={item}>{item}</li>)}</ul> : <div className="empty-state">{emptyLabel}</div>}
    </div>
  )
}

function LoadingBlock() {
  return (
    <div className="loading-block">
      <LoaderCircle size={18} className="spin" />
      <span>Загрузка панели...</span>
    </div>
  )
}

function LoadingInline() {
  return (
    <div className="loading-inline">
      <LoaderCircle size={16} className="spin" />
      <span>Обновляем данные...</span>
    </div>
  )
}

export default App
