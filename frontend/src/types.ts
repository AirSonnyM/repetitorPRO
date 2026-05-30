export type UserRole = 'tutor' | 'student' | 'parent' | 'admin'
export type LessonFormat = 'online' | 'offline'
export type LessonStatus = 'scheduled' | 'completed' | 'canceled' | 'moved'
export type AssignmentStatus = 'assigned' | 'in_review' | 'checked' | 'overdue'
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'

export interface PaginatedResponse<T> {
  items: T[]
  total: number
}

export interface UserRecord {
  id: number
  full_name: string
  email: string
  phone?: string | null
  role: UserRole
  is_active: boolean
  created_at: string
  education?: string | null
  experience_years?: number | null
  is_verified?: boolean | null
  bio?: string | null
  grade?: string | null
  goals?: string | null
  relationship_label?: string | null
}

export interface SubjectRecord {
  id: number
  name: string
  category?: string | null
}

export interface TopicRecord {
  id: number
  tutor_id: number
  subject_id: number
  title: string
  order_number?: number | null
  description?: string | null
  materials_count: number
  homework_bank_count: number
  tutor_name?: string | null
  subject_name?: string | null
}

export interface LessonRecord {
  id: number
  topic_id: number
  tutor_id: number
  student_id: number
  starts_at: string
  duration_minutes: number
  format: LessonFormat
  status: LessonStatus
  notes?: string | null
  tutor_name?: string | null
  student_name?: string | null
  topic_title?: string | null
}

export interface AssignmentRecord {
  id: number
  lesson_id: number
  title: string
  description: string
  max_score: number
  due_at: string
  status: AssignmentStatus
  tutor_name?: string | null
  student_name?: string | null
  lesson_starts_at?: string | null
}

export interface SubmissionRecord {
  id: number
  assignment_id: number
  submitted_at?: string | null
  answer_text?: string | null
  file_url?: string | null
  score?: number | null
  teacher_comment?: string | null
  checked_at?: string | null
  assignment_title?: string | null
  student_name?: string | null
  tutor_name?: string | null
  lesson_starts_at?: string | null
}

export interface PaymentRecord {
  id: number
  lesson_id: number
  amount: number
  platform_fee: number
  tutor_payout: number
  status: PaymentStatus
  transaction_code: string
  paid_at?: string | null
  tutor_name?: string | null
  student_name?: string | null
  lesson_starts_at?: string | null
}

export interface DashboardStats {
  users_total: number
  tutors_total: number
  students_total: number
  active_lessons: number
  assignments_open: number
  payments_pending: number
  revenue_total: number
  payout_total: number
}
