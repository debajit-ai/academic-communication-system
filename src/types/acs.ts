export type RoleView = 'student' | 'faculty' | 'cr';

export type DoubtCategory = 'Academic Doubt' | 'Grading' | 'Project' | 'Admin';

export type DoubtStatus = 'open' | 'pinned_faq' | 'cabin_invited' | 'resolved';

export type CabinStatus = 'In Cabin' | 'Online' | 'Away' | 'Busy';

export type TriageBucket = 'urgent' | 'faq_candidate' | 'cabin';

export type DoubtDeliveryStatus = 'sent' | 'delivered' | 'seen';

export type NotificationPriority = 'normal' | 'urgent';

export type RealtimeConnectionStatus =
  | 'connecting'
  | 'reconnecting'
  | 'connected'
  | 'offline'
  | 'disabled';

export interface NotificationRecord {
  id: string;
  recipient_faculty_id: string;
  doubt_id: string;
  ticket_code: string;
  course_id: string;
  course_code: string;
  student_id: string;
  student_name: string;
  title: string;
  preview: string;
  priority: NotificationPriority;
  category?: DoubtCategory;
  created_at: string;
  delivered_at: string | null;
  read_at: string | null;
  acknowledged_at: string | null;
  is_highlighted: boolean;
}

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';

export type SlotStatus = 'available' | 'booked' | 'blocked' | 'completed';

export type DigestTopicType =
  | 'Syllabus'
  | 'Deadlines'
  | 'Lab Schedules'
  | 'Grading / Exam'
  | 'Logistics';

export interface Course {
  id: string;
  code: string;
  name: string;
  semester: string;
  credits: number;
  facultyId: string;
  topics: string[];
}

export interface StudentProfile {
  id: string;
  name: string;
  rollNumber: string;
  email: string;
  semester: string;
  section: string;
  initials: string;
  enrolledCourseIds: string[];
}

export interface CRProfile {
  id: string;
  name: string;
  rollNumber: string;
  email: string;
  batchLabel: string;
  initials: string;
  managedCourseIds: string[];
}

export interface FacultyMember {
  id: string;
  name: string;
  title: string;
  department: string;
  email: string;
  courseId: string;
  cabinNumber: string;
  officeHoursText: string;
  status: CabinStatus;
  focusMode?: boolean;
  dailyCap: number;
  maxBookingsPerSlot?: number;
  avgResponseSla: string;
  initials: string;
}

export interface PeerReply {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface DoubtItem {
  id: string;
  ticketCode: string;
  courseId: string;
  category: DoubtCategory;
  lectureTopic: string;
  title: string;
  description: string;
  authorName: string;
  studentId?: string;
  createdAt: string;
  upvotes: number;
  upvotedByCurrentStudent: boolean;
  status: DoubtStatus;
  isPinnedFaq: boolean;
  answer?: string;
  answeredBy?: string;
  answeredAt?: string;
  cabinNote?: string;
  suggestedSlotId?: string;
  resolutionNote?: string;
  triageBucket?: TriageBucket;
  clusterCount?: number;
  suggestedAnswer?: string;
  autoResolvedByFaqId?: string;
  escalatedToCR?: boolean;
  peerReplies?: PeerReply[];
  priority?: NotificationPriority;
  delivery_status?: DoubtDeliveryStatus;
}

export interface CabinSlot {
  id: string;
  facultyId: string;
  day: Weekday;
  startTime: string;
  endTime: string;
  status: SlotStatus;
  maxBookings?: number;
  bookedBy?: string;
  agenda?: string;
  linkedDoubtId?: string;
  bookedAt?: string;
}

export interface CabinBookingRecord {
  id: string;
  slotId: string;
  facultyId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  day: Weekday;
  startTime: string;
  endTime: string;
  agenda: string;
  status: 'booked' | 'completed';
  bookedAt: string;
}

export interface CRDigestItem {
  id: string;
  topicType: DigestTopicType;
  summary: string;
  affectedCount: number;
}

export interface CRDigest {
  id: string;
  digestCode: string;
  courseId: string;
  facultyId: string;
  crName: string;
  title: string;
  batchLabel: string;
  createdAt: string;
  items: CRDigestItem[];
  status: 'pending' | 'replied';
  facultyReply?: string;
  repliedAt?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: RoleView;
  subtitle: string;
  initials: string;
  facultyId?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: AuthUser | null;
}

export interface WeeklyDigestRecord {
  id: string;
  courseId: string;
  title: string;
  summaryNote: string;
  includedDoubtIds: string[];
  publishedAt: string;
  publishedBy: string;
}

export type AnnouncementTemplate = 'Exam notice' | 'Class cancelled' | 'Doubt session';

export interface ClassAnnouncement {
  id: string;
  courseId: string;
  template: AnnouncementTemplate;
  title: string;
  message: string;
  publishedAt: string;
  publishedBy: string;
}

export interface ThankYouNote {
  id: string;
  facultyId: string;
  fromName: string;
  slotLabel: string;
  message: string;
  createdAt: string;
}

export interface ACSState {
  version: number;
  role: RoleView;
  activeFacultyId: string;
  studentName: string;
  crName: string;
  courses: Course[];
  faculty: FacultyMember[];
  doubts: DoubtItem[];
  slots: CabinSlot[];
  digests: CRDigest[];
  weeklyDigests: WeeklyDigestRecord[];
  announcements: ClassAnnouncement[];
  thankYouNotes: ThankYouNote[];
  deflectedCount: number;
}
