import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  BookOpen,
  CalendarClock,
  CreditCard,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  Home,
  LoaderCircle,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'

import { api } from './api'
import './index.css'
import type {
  AssignmentRecord,
  DashboardStats,
  LessonRecord,
  PaymentRecord,
  SubjectRecord,
  SubmissionRecord,
  TopicRecord,
  UserRecord,
} from './types'

type ResourceKey =
  | 'dashboard'
  | 'users'
  | 'subjects'
  | 'topics'
  | 'lessons'
  | 'assignments'
  | 'submissions'
  | 'payments'

type CrudResourceKey = Exclude<ResourceKey, 'dashboard'>

type Option = { value: string | number; label: string }

type FieldConfig = {
  key: string
  label: string
  type: 'text' | 'email' | 'number' | 'textarea' | 'select' | 'datetime-local' | 'checkbox'
  required?: boolean
  options?: Option[]
  placeholder?: string
}

type ColumnConfig<T> = {
  key: keyof T | string
  label: string
  render?: (row: T) => ReactNode
}

type ResourceConfig<T> = {
  title: string
  subtitle: string
  resource: string
  columns: ColumnConfig<T>[]
  fields: FieldConfig[]
  defaultValues: Record<string, unknown>
  searchPlaceholder: string
  filters?: {
    key: string
    label: string
    options: Option[]
  }[]
}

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

const navigation = [
  { key: 'dashboard', label: 'Обзор', icon: Home },
  { key: 'users', label: 'Пользователи', icon: Users },
  { key: 'subjects', label: 'Предметы', icon: BookOpen },
  { key: 'topics', label: 'Темы', icon: GraduationCap },
  { key: 'lessons', label: 'Уроки', icon: CalendarClock },
  { key: 'assignments', label: 'Задания', icon: FileSpreadsheet },
  { key: 'submissions', label: 'Сдачи', icon: Send },
  { key: 'payments', label: 'Оплаты', icon: CreditCard },
] as const

const MAX_PAGE_SIZE = 100

const formatDate = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

const formatMoney = (value?: number | null) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(value ?? 0)

const badgeClass = (tone: 'green' | 'yellow' | 'red' | 'blue' | 'gray') =>
  `badge badge--${tone}`

function App() {
  const [current, setCurrent] = useState<ResourceKey>('dashboard')
  const [dashboard, setDashboard] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [users, setUsers] = useState<UserRecord[]>([])
  const [subjects, setSubjects] = useState<SubjectRecord[]>([])
  const [topics, setTopics] = useState<TopicRecord[]>([])
  const [lessons, setLessons] = useState<LessonRecord[]>([])
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([])
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])

  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formState, setFormState] = useState<Record<string, unknown>>({})
  const [isEditorOpen, setIsEditorOpen] = useState(false)

  const tutorOptions = useMemo<Option[]>(
    () => users.filter((user) => user.role === 'tutor').map((user) => ({ value: user.id, label: user.full_name })),
    [users],
  )

  const studentOptions = useMemo<Option[]>(
    () => users.filter((user) => user.role === 'student').map((user) => ({ value: user.id, label: user.full_name })),
    [users],
  )

  const subjectOptions = useMemo<Option[]>(() => subjects.map((subject) => ({ value: subject.id, label: subject.name })), [subjects])
  const topicOptions = useMemo<Option[]>(() => topics.map((topic) => ({ value: topic.id, label: topic.title })), [topics])
  const lessonOptions = useMemo<Option[]>(
    () =>
      lessons.map((lesson) => ({
        value: lesson.id,
        label: `${lesson.topic_title ?? 'Урок'} · ${lesson.student_name ?? 'ученик'} · ${formatDate(lesson.starts_at)}`,
      })),
    [lessons],
  )
  const assignmentOptions = useMemo<Option[]>(
    () => assignments.map((assignment) => ({ value: assignment.id, label: `${assignment.title} · ${assignment.student_name ?? ''}` })),
    [assignments],
  )

  const resourceConfigs = useMemo((): Record<Exclude<ResourceKey, 'dashboard'>, ResourceConfig<any>> => ({
    users: {
      title: 'Пользователи',
      subtitle: 'Управление ролями, активностью и учебными профилями.',
      resource: 'users',
      searchPlaceholder: 'Поиск по имени или email',
      filters: [
        { key: 'role', label: 'Роль', options: [{ value: '', label: 'Все роли' }, ...roleOptions] },
        { key: 'active', label: 'Статус', options: [{ value: '', label: 'Все' }, { value: 'true', label: 'Активные' }, { value: 'false', label: 'Неактивные' }] },
      ],
      defaultValues: { full_name: '', email: '', phone: '', role: 'student', is_active: true, grade: '', goals: '' },
      fields: [
        { key: 'full_name', label: 'ФИО', type: 'text', required: true },
        { key: 'email', label: 'Email', type: 'email', required: true },
        { key: 'phone', label: 'Телефон', type: 'text' },
        { key: 'role', label: 'Роль', type: 'select', required: true, options: roleOptions },
        { key: 'is_active', label: 'Активный профиль', type: 'checkbox' },
        { key: 'education', label: 'Образование', type: 'textarea' },
        { key: 'experience_years', label: 'Стаж (лет)', type: 'number' },
        { key: 'is_verified', label: 'Верифицирован', type: 'checkbox' },
        { key: 'bio', label: 'Описание', type: 'textarea' },
        { key: 'grade', label: 'Класс', type: 'text' },
        { key: 'goals', label: 'Цели', type: 'textarea' },
        { key: 'relationship_label', label: 'Связь с учеником', type: 'text' },
      ],
      columns: [
        { key: 'full_name', label: 'Пользователь' },
        { key: 'role', label: 'Роль', render: (row: UserRecord) => <span className={badgeClass('blue')}>{row.role}</span> },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Телефон' },
        { key: 'is_active', label: 'Статус', render: (row: UserRecord) => <span className={badgeClass(row.is_active ? 'green' : 'gray')}>{row.is_active ? 'Активен' : 'Отключён'}</span> },
      ],
    },
    subjects: {
      title: 'Предметы',
      subtitle: 'Справочник направлений обучения.',
      resource: 'subjects',
      searchPlaceholder: 'Поиск по названию предмета',
      defaultValues: { name: '', category: '' },
      fields: [
        { key: 'name', label: 'Название', type: 'text', required: true },
        { key: 'category', label: 'Категория', type: 'text' },
      ],
      columns: [
        { key: 'name', label: 'Предмет' },
        { key: 'category', label: 'Категория' },
      ],
    },
    topics: {
      title: 'Темы и контент',
      subtitle: 'Темы репетиторов, материалы и банк заданий.',
      resource: 'topics',
      searchPlaceholder: 'Поиск по теме',
      defaultValues: { tutor_id: '', subject_id: '', title: '', order_number: 1, description: '', materials_count: 0, homework_bank_count: 0 },
      fields: [
        { key: 'tutor_id', label: 'Репетитор', type: 'select', required: true, options: tutorOptions },
        { key: 'subject_id', label: 'Предмет', type: 'select', required: true, options: subjectOptions },
        { key: 'title', label: 'Тема', type: 'text', required: true },
        { key: 'order_number', label: 'Порядок', type: 'number' },
        { key: 'description', label: 'Описание', type: 'textarea' },
        { key: 'materials_count', label: 'Материалов', type: 'number' },
        { key: 'homework_bank_count', label: 'ДЗ в банке', type: 'number' },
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
      title: 'Уроки',
      subtitle: 'Запись, статусы занятий и расписание.',
      resource: 'lessons',
      searchPlaceholder: 'Сейчас поиск по таблице не используется',
      filters: [{ key: 'status', label: 'Статус', options: [{ value: '', label: 'Все' }, ...lessonStatusOptions] }],
      defaultValues: { topic_id: '', tutor_id: '', student_id: '', starts_at: '', duration_minutes: 60, format: 'online', status: 'scheduled', notes: '' },
      fields: [
        { key: 'topic_id', label: 'Тема', type: 'select', required: true, options: topicOptions },
        { key: 'tutor_id', label: 'Репетитор', type: 'select', required: true, options: tutorOptions },
        { key: 'student_id', label: 'Ученик', type: 'select', required: true, options: studentOptions },
        { key: 'starts_at', label: 'Начало', type: 'datetime-local', required: true },
        { key: 'duration_minutes', label: 'Длительность', type: 'number', required: true },
        { key: 'format', label: 'Формат', type: 'select', required: true, options: lessonFormatOptions },
        { key: 'status', label: 'Статус', type: 'select', required: true, options: lessonStatusOptions },
        { key: 'notes', label: 'Комментарий', type: 'textarea' },
      ],
      columns: [
        { key: 'topic_title', label: 'Тема' },
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'starts_at', label: 'Старт', render: (row: LessonRecord) => formatDate(row.starts_at) },
        { key: 'status', label: 'Статус', render: (row: LessonRecord) => <span className={badgeClass(row.status === 'completed' ? 'green' : row.status === 'scheduled' ? 'blue' : row.status === 'moved' ? 'yellow' : 'red')}>{row.status}</span> },
      ],
    },
    assignments: {
      title: 'Задания',
      subtitle: 'Домашняя работа, сроки и проверки.',
      resource: 'assignments',
      searchPlaceholder: 'Поиск по заголовку задания',
      filters: [{ key: 'status', label: 'Статус', options: [{ value: '', label: 'Все' }, ...assignmentStatusOptions] }],
      defaultValues: { lesson_id: '', title: '', description: '', max_score: 10, due_at: '', status: 'assigned' },
      fields: [
        { key: 'lesson_id', label: 'Урок', type: 'select', required: true, options: lessonOptions },
        { key: 'title', label: 'Название', type: 'text', required: true },
        { key: 'description', label: 'Описание', type: 'textarea', required: true },
        { key: 'max_score', label: 'Макс. балл', type: 'number', required: true },
        { key: 'due_at', label: 'Срок', type: 'datetime-local', required: true },
        { key: 'status', label: 'Статус', type: 'select', required: true, options: assignmentStatusOptions },
      ],
      columns: [
        { key: 'title', label: 'Задание' },
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'due_at', label: 'Срок', render: (row: AssignmentRecord) => formatDate(row.due_at) },
        { key: 'status', label: 'Статус', render: (row: AssignmentRecord) => <span className={badgeClass(row.status === 'checked' ? 'green' : row.status === 'overdue' ? 'red' : row.status === 'in_review' ? 'yellow' : 'blue')}>{row.status}</span> },
      ],
    },
    submissions: {
      title: 'Сдачи и оценки',
      subtitle: 'Ответы учеников, проверка и комментарии.',
      resource: 'submissions',
      searchPlaceholder: 'Поиск недоступен для этой секции',
      defaultValues: { assignment_id: '', submitted_at: '', answer_text: '', file_url: '', score: 0, teacher_comment: '', checked_at: '' },
      fields: [
        { key: 'assignment_id', label: 'Задание', type: 'select', required: true, options: assignmentOptions },
        { key: 'submitted_at', label: 'Сдано', type: 'datetime-local' },
        { key: 'answer_text', label: 'Ответ', type: 'textarea' },
        { key: 'file_url', label: 'Файл / ссылка', type: 'text' },
        { key: 'score', label: 'Балл', type: 'number' },
        { key: 'teacher_comment', label: 'Комментарий', type: 'textarea' },
        { key: 'checked_at', label: 'Проверено', type: 'datetime-local' },
      ],
      columns: [
        { key: 'assignment_title', label: 'Задание' },
        { key: 'student_name', label: 'Сдал ученик' },
        { key: 'tutor_name', label: 'Проверяет репетитор' },
        { key: 'submitted_at', label: 'Сдано', render: (row: SubmissionRecord) => formatDate(row.submitted_at) },
        { key: 'score', label: 'Балл', render: (row: SubmissionRecord) => row.score ?? '—' },
        { key: 'checked_at', label: 'Проверено', render: (row: SubmissionRecord) => formatDate(row.checked_at) },
      ],
    },
    payments: {
      title: 'Платежи',
      subtitle: 'Оплаты, комиссия платформы и выплаты репетиторам.',
      resource: 'payments',
      searchPlaceholder: 'Сейчас поиск по таблице не используется',
      filters: [{ key: 'status', label: 'Статус', options: [{ value: '', label: 'Все' }, ...paymentStatusOptions] }],
      defaultValues: { lesson_id: '', amount: 0, platform_fee: 0, tutor_payout: 0, status: 'pending', transaction_code: '', paid_at: '' },
      fields: [
        { key: 'lesson_id', label: 'Урок', type: 'select', required: true, options: lessonOptions },
        { key: 'amount', label: 'Сумма', type: 'number', required: true },
        { key: 'platform_fee', label: 'Комиссия', type: 'number', required: true },
        { key: 'tutor_payout', label: 'К выплате', type: 'number', required: true },
        { key: 'status', label: 'Статус', type: 'select', required: true, options: paymentStatusOptions },
        { key: 'transaction_code', label: 'Код транзакции', type: 'text', required: true },
        { key: 'paid_at', label: 'Дата оплаты', type: 'datetime-local' },
      ],
      columns: [
        { key: 'student_name', label: 'Ученик' },
        { key: 'tutor_name', label: 'Репетитор' },
        { key: 'amount', label: 'Сумма', render: (row: PaymentRecord) => formatMoney(row.amount) },
        { key: 'platform_fee', label: 'Комиссия', render: (row: PaymentRecord) => formatMoney(row.platform_fee) },
        { key: 'status', label: 'Статус', render: (row: PaymentRecord) => <span className={badgeClass(row.status === 'paid' ? 'green' : row.status === 'pending' ? 'yellow' : row.status === 'refunded' ? 'blue' : 'red')}>{row.status}</span> },
      ],
    },
  }), [assignmentOptions, assignments, lessonOptions, studentOptions, subjectOptions, topicOptions, tutorOptions, users])

  useEffect(() => {
    void bootstrap()
  }, [])

  useEffect(() => {
    if (current !== 'dashboard') {
      resetForm()
      void loadResource(current)
    } else {
      void loadDashboard()
    }
  }, [current, search, filters])

  const bootstrap = async () => {
    setLoading(true)
    setError(null)
    try {
      await Promise.all([
        loadDashboard(),
        loadUsersBase(),
        loadSubjectsBase(),
        loadTopicsBase(),
        loadLessonsBase(),
        loadAssignmentsBase(),
      ])
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const loadDashboard = async () => {
    const data = await api.dashboard()
    setDashboard(data)
  }

  const loadUsersBase = async () => {
    const data = await api.users(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setUsers(data.items)
  }

  const loadSubjectsBase = async () => {
    const data = await api.subjects(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setSubjects(data.items)
  }

  const loadTopicsBase = async () => {
    const data = await api.topics(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setTopics(data.items)
  }

  const loadLessonsBase = async () => {
    const data = await api.lessons(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setLessons(data.items)
  }

  const loadAssignmentsBase = async () => {
    const data = await api.assignments(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setAssignments(data.items)
  }

  const loadSubmissionsBase = async () => {
    const data = await api.submissions(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setSubmissions(data.items)
  }

  const loadPaymentsBase = async () => {
    const data = await api.payments(`?page=1&page_size=${MAX_PAGE_SIZE}`)
    setPayments(data.items)
  }

  const loadResource = async (resource: ResourceKey) => {
    setLoading(true)
    setError(null)
    try {
      switch (resource) {
        case 'users': {
          const params = new URLSearchParams({ page: '1', page_size: '100' })
          if (search) params.set('search', search)
          if (filters.role) params.set('role', filters.role)
          if (filters.active) params.set('active', filters.active)
          const data = await api.users(`?${params.toString()}`)
          setUsers(data.items)
          break
        }
        case 'subjects': {
          const params = new URLSearchParams({ page: '1', page_size: '100' })
          if (search) params.set('search', search)
          const data = await api.subjects(`?${params.toString()}`)
          setSubjects(data.items)
          break
        }
        case 'topics': {
          const params = new URLSearchParams({ page: '1', page_size: '100' })
          if (search) params.set('search', search)
          const data = await api.topics(`?${params.toString()}`)
          setTopics(data.items)
          break
        }
        case 'lessons': {
          const params = new URLSearchParams({ page: '1', page_size: '100' })
          if (filters.status) params.set('status', filters.status)
          const data = await api.lessons(`?${params.toString()}`)
          setLessons(data.items)
          break
        }
        case 'assignments': {
          const params = new URLSearchParams({ page: '1', page_size: '100' })
          if (search) params.set('search', search)
          if (filters.status) params.set('status', filters.status)
          const data = await api.assignments(`?${params.toString()}`)
          setAssignments(data.items)
          break
        }
        case 'submissions': {
          const data = await api.submissions('?page=1&page_size=100')
          setSubmissions(data.items)
          break
        }
        case 'payments': {
          const params = new URLSearchParams({ page: '1', page_size: '100' })
          if (filters.status) params.set('status', filters.status)
          const data = await api.payments(`?${params.toString()}`)
          setPayments(data.items)
          break
        }
        default:
          break
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const currentConfig = current === 'dashboard' ? null : resourceConfigs[current as CrudResourceKey]
  const currentRows = current === 'users'
    ? users
    : current === 'subjects'
      ? subjects
      : current === 'topics'
        ? topics
        : current === 'lessons'
          ? lessons
          : current === 'assignments'
            ? assignments
            : current === 'submissions'
              ? submissions
              : payments

  const resetForm = () => {
    if (!currentConfig) return
    setEditingId(null)
    setFormState({ ...currentConfig.defaultValues })
  }

  useEffect(() => {
    if (currentConfig) {
      setFormState({ ...currentConfig.defaultValues })
      setEditingId(null)
    }
  }, [currentConfig])

  const openEdit = (row: Record<string, unknown>) => {
    if (!currentConfig) return
    const normalized = { ...currentConfig.defaultValues, ...row }
    for (const field of currentConfig.fields) {
      if (field.type === 'datetime-local' && typeof normalized[field.key] === 'string' && normalized[field.key]) {
        normalized[field.key] = toLocalInput(normalized[field.key] as string)
      }
    }
    setFormState(normalized)
    setEditingId(Number(row.id))
    setIsEditorOpen(true)
  }

  const openCreate = () => {
    resetForm()
    setIsEditorOpen(true)
  }

  const closeEditor = () => {
    setIsEditorOpen(false)
    resetForm()
  }

  const toLocalInput = (value: string) => {
    const date = new Date(value)
    const offset = date.getTimezoneOffset()
    const local = new Date(date.getTime() - offset * 60_000)
    return local.toISOString().slice(0, 16)
  }

  const fromLocalInput = (value: unknown) => (typeof value === 'string' && value ? new Date(value).toISOString() : null)

  const normalizePayload = (resource: CrudResourceKey) => {
    const payload = { ...formState }
    for (const [key, value] of Object.entries(payload)) {
      if (value === '') payload[key] = null
      if (['tutor_id', 'subject_id', 'topic_id', 'student_id', 'lesson_id', 'assignment_id', 'duration_minutes', 'order_number', 'materials_count', 'homework_bank_count', 'experience_years', 'max_score', 'score', 'amount', 'platform_fee', 'tutor_payout'].includes(key)) {
        if (payload[key] !== null && payload[key] !== undefined) payload[key] = Number(payload[key])
      }
      if (['starts_at', 'due_at', 'submitted_at', 'checked_at', 'paid_at'].includes(key)) {
        payload[key] = fromLocalInput(payload[key])
      }
    }
    if (resource === 'users' && payload.role !== 'tutor') {
      payload.education = null
      payload.experience_years = null
      payload.is_verified = false
      payload.bio = null
    }
    if (resource === 'users' && payload.role !== 'student') {
      payload.grade = null
      payload.goals = null
    }
    if (resource === 'users' && payload.role !== 'parent') {
      payload.relationship_label = null
    }
    return payload
  }

  const saveCurrent = async () => {
    if (!currentConfig) return
    setSaving(true)
    setError(null)
    try {
      const payload = normalizePayload(current as CrudResourceKey)
      if (editingId) {
        await api.update(currentConfig.resource, editingId, payload)
      } else {
        await api.create(currentConfig.resource, payload)
      }
      await Promise.all([
        loadResource(current),
        loadUsersBase(),
        loadSubjectsBase(),
        loadTopicsBase(),
        loadLessonsBase(),
        loadAssignmentsBase(),
        loadSubmissionsBase(),
        loadPaymentsBase(),
        loadDashboard(),
      ])
      closeEditor()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const removeCurrent = async (id: number) => {
    if (!currentConfig) return
    if (!window.confirm('Удалить запись?')) return
    setSaving(true)
    setError(null)
    try {
      await api.remove(currentConfig.resource, id)
      await loadResource(current)
      await loadDashboard()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const renderDashboard = () => (
    <>
      <section className="hero-panel">
        <div>
          <p className="eyebrow">TutorPro Control Center</p>
          <h1>Админка платформы репетиторов</h1>
          <p className="hero-copy">
            Единый экран для пользователей, тем, уроков, домашних заданий, сдач и платежей.
          </p>
        </div>
        <div className="hero-grid">
          <StatCard icon={Users} label="Пользователи" value={dashboard?.users_total ?? 0} tone="blue" />
          <StatCard icon={GraduationCap} label="Репетиторы" value={dashboard?.tutors_total ?? 0} tone="green" />
          <StatCard icon={ShieldCheck} label="Ученики" value={dashboard?.students_total ?? 0} tone="yellow" />
          <StatCard icon={CalendarClock} label="Активные уроки" value={dashboard?.active_lessons ?? 0} tone="blue" />
          <StatCard icon={FileSpreadsheet} label="Открытые задания" value={dashboard?.assignments_open ?? 0} tone="yellow" />
          <StatCard icon={CreditCard} label="Ожидают оплаты" value={dashboard?.payments_pending ?? 0} tone="red" />
        </div>
      </section>

      <section className="metrics-grid">
        <MetricPanel title="Доход платформы" value={formatMoney(dashboard?.revenue_total)} />
        <MetricPanel title="Сумма выплат" value={formatMoney(dashboard?.payout_total)} />
      </section>

      <section className="activity-band">
        <div className="activity-block">
          <h2>Что уже можно делать</h2>
          <ul className="activity-list">
            <li>Добавлять и фильтровать пользователей по ролям и активности</li>
            <li>Вести темы, уроки и домашние задания</li>
            <li>Фиксировать сдачи, проверки и комментарии</li>
            <li>Отслеживать статусы оплат и комиссий</li>
            <li>Использовать OpenAPI / Swagger для интеграций</li>
          </ul>
        </div>
        <div className="activity-block activity-block--dark">
          <h2>Локальный стек</h2>
          <dl className="stack-list">
            <div><dt>Backend</dt><dd>FastAPI + SQLAlchemy</dd></div>
            <div><dt>DB</dt><dd>SQLite dev / PostgreSQL ready</dd></div>
            <div><dt>Frontend</dt><dd>React + Vite + TypeScript</dd></div>
            <div><dt>Docs</dt><dd>Swagger на /docs</dd></div>
          </dl>
        </div>
      </section>
    </>
  )

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">TP</div>
          <div>
            <strong>TutorPro</strong>
            <p>Admin Suite</p>
          </div>
        </div>

        <nav className="nav-list">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${current === item.key ? 'nav-item--active' : ''}`}
                onClick={() => {
                  setSearch('')
                  setFilters({})
                  setCurrent(item.key as ResourceKey)
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footnote">
          <p>Локальный режим</p>
          <span>SQLite сейчас, PostgreSQL потом через DATABASE_URL</span>
        </div>
      </aside>

      <main className="main-shell">
        <header className="topbar">
          <div>
            <h2>{current === 'dashboard' ? 'Обзор системы' : currentConfig?.title}</h2>
            <p>{current === 'dashboard' ? 'Сводка по платформе и ключевым потокам.' : currentConfig?.subtitle}</p>
          </div>
          <div className="toolbar-actions">
            <button type="button" className="icon-button" onClick={() => void bootstrap()} title="Обновить">
              <RefreshCcw size={16} />
            </button>
          </div>
        </header>

        {error ? <div className="alert">{error}</div> : null}

        {loading && !dashboard && current === 'dashboard' ? (
          <LoadingBlock />
        ) : current === 'dashboard' ? (
          renderDashboard()
        ) : (
          <div className="workspace">
            <section className="table-area">
              <div className="filters-bar">
                <div className="searchbox">
                  <Search size={16} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={currentConfig?.searchPlaceholder}
                  />
                </div>

                {currentConfig?.filters?.map((filter) => (
                  <label key={filter.key} className="filter-select">
                    <Filter size={14} />
                    <select
                      value={filters[filter.key] ?? ''}
                      onChange={(event) => setFilters((prev) => ({ ...prev, [filter.key]: event.target.value }))}
                    >
                      {filter.options.map((option) => (
                        <option key={`${filter.key}-${option.value}`} value={String(option.value)}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}

                <button type="button" className="primary-button add-button" onClick={openCreate}>
                  <Plus size={16} />
                  <span>Добавить запись</span>
                </button>
              </div>

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      {currentConfig?.columns.map((column) => (
                        <th key={String(column.key)}>{column.label}</th>
                      ))}
                      <th className="actions-cell">Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={(currentConfig?.columns.length ?? 0) + 1}>
                          <LoadingInline />
                        </td>
                      </tr>
                    ) : currentRows.length === 0 ? (
                      <tr>
                        <td colSpan={(currentConfig?.columns.length ?? 0) + 1}>
                          <div className="empty-state">Ничего не найдено</div>
                        </td>
                      </tr>
                    ) : (
                      currentRows.map((row) => {
                        const displayRow = row as unknown as Record<string, unknown>
                        const rowId = (row as unknown as { id: number }).id

                        return (
                        <tr key={rowId}>
                          {currentConfig?.columns.map((column) => (
                            <td key={String(column.key)}>
                              {column.render
                                ? column.render(row)
                                : String(displayRow[column.key as string] ?? '—')}
                            </td>
                          ))}
                          <td className="actions-cell">
                            <button type="button" className="row-action" onClick={() => openEdit(row as unknown as Record<string, unknown>)}>
                              <Save size={14} />
                            </button>
                            <button type="button" className="row-action row-action--danger" onClick={() => void removeCurrent(rowId)}>
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>

      {current !== 'dashboard' && currentConfig && isEditorOpen ? (
        <div className="modal-backdrop" onClick={closeEditor}>
          <div className="modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="editor-header">
              <div>
                <strong>{editingId ? 'Редактирование записи' : 'Новая запись'}</strong>
                <p>{currentConfig.title}</p>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={resetForm}>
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
                  onChange={(value) => setFormState((prev) => ({ ...prev, [field.key]: value }))}
                />
              ))}
            </div>

            <div className="editor-actions">
              <button type="button" className="primary-button" onClick={() => void saveCurrent()} disabled={saving}>
                {saving ? <LoaderCircle size={16} className="spin" /> : <Save size={16} />}
                <span>{editingId ? 'Сохранить изменения' : 'Создать запись'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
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
      <input
        type={field.type}
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(event) => onChange(field.type === 'number' ? event.target.value : event.target.value)}
        placeholder={field.placeholder}
      />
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
