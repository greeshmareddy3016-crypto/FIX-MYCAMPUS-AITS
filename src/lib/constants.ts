import type { ComplaintPriority, ComplaintStatus, UserRoleName } from '@/src/types/domain';

export const APP_INFO = {
  name: 'Fix My Campus',
  tagline: 'Report It. Track It. Get It Fixed.',
  institution: 'Annamacharya Institute of Technology & Sciences (AITS), Kadapa',
  shortInstitution: 'AITS Kadapa',
  campusAddress: 'Utukur (Post), Chinthakomma Dinne (V&M), Kadapa, Andhra Pradesh – 516003',
  officialSiteUrl: 'https://aitskadapa.ac.in/',
  officialGalleryUrl: 'https://aitskadapa.ac.in/gallery',
  officialBrochureUrl:
    'https://aitskadapa.ac.in/img/pdf/aits-kadapa-brochures_compressed-English-Version.pdf',
  officialGrievanceUrl: 'https://aitskadapa.edugrievance.com/',
  defaultPrototypeNotice:
    'Student-developed prototype; not an official AITS service unless formally authorized.',
} as const;

export const CAMPUS_IMAGES = {
  aerialHero: {
    src: '/images/aits-kadapa/aits-kadapa-campus-aerial.jpg',
    alt: 'Aerial exterior photograph of Annamacharya Institute of Technology & Sciences, Kadapa main campus',
    caption: 'AITS Kadapa main campus exterior — official source: aitskadapa.ac.in',
  },
  students: {
    src: '/images/aits-kadapa/aits-kadapa-students.jpg',
    alt: 'AITS Kadapa students collaborating on campus with a laptop',
    caption: 'Students collaborating at AITS Kadapa — official source: aitskadapa.ac.in',
  },
  courtyard: {
    src: '/images/aits-kadapa/aits-kadapa-courtyard.jpg',
    alt: 'AITS Kadapa campus facade and courtyard area',
    caption: 'Campus facade at AITS Kadapa — official source: aitskadapa.ac.in',
  },
  grounds: {
    src: '/images/aits-kadapa/aits-kadapa-grounds.jpg',
    alt: 'Outdoor campus grounds and activity court at AITS Kadapa',
    caption: 'Outdoor activity court at AITS Kadapa — official source: aitskadapa.ac.in',
  },
  seminarHall: {
    src: '/images/aits-kadapa/aits-kadapa-seminar-hall.jpg',
    alt: 'Lecture and seminar hall interior at AITS Kadapa',
    caption: 'Seminar hall interior at AITS Kadapa — official source: aitskadapa.ac.in/gallery',
  },
} as const;

export interface DefaultCategory {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
}

// Generic initial category list per specification. Administrators can modify these in Firestore.
// These are NOT represented as official AITS departments.
export const DEFAULT_GENERIC_CATEGORIES: DefaultCategory[] = [
  { id: 'infrastructure', name: 'Infrastructure / Building', description: 'Walls, ceilings, roofing, doors, windows, and structural repairs.', sortOrder: 1 },
  { id: 'electrical', name: 'Electrical', description: 'Lighting, fans, switches, power outlets, and wiring hazards.', sortOrder: 2 },
  { id: 'classroom', name: 'Classroom', description: 'Boards, projectors, podiums, ventilation, and classroom upkeep.', sortOrder: 3 },
  { id: 'laboratory', name: 'Laboratory / Equipment', description: 'Lab instruments, workstations, software, and safety gear.', sortOrder: 4 },
  { id: 'washroom', name: 'Washroom / Cleanliness', description: 'Restroom sanitation, plumbing leaks, and housekeeping needs.', sortOrder: 5 },
  { id: 'water', name: 'Drinking Water', description: 'Water coolers, purifiers, filters, and supply issues.', sortOrder: 6 },
  { id: 'internet', name: 'Internet / Wi-Fi', description: 'Network outages, access points, and connectivity problems.', sortOrder: 7 },
  { id: 'furniture', name: 'Furniture', description: 'Desks, benches, chairs, tables, and storage fixtures.', sortOrder: 8 },
  { id: 'transport', name: 'Transport', description: 'Bus routes, parking areas, and campus transit facilities.', sortOrder: 9 },
  { id: 'canteen', name: 'Canteen', description: 'Dining area upkeep, seating, hygiene, and utilities.', sortOrder: 10 },
  { id: 'safety', name: 'Safety / Security', description: 'Lighting in dark corridors, hazards, gates, and security concerns.', sortOrder: 11 },
  { id: 'academic', name: 'Academic / Administrative', description: 'Operational coordination issues affecting facilities or access.', sortOrder: 12 },
  { id: 'other', name: 'Other', description: 'General campus maintenance or operational concerns.', sortOrder: 13 },
];

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  assigned: 'Assigned',
  in_progress: 'In progress',
  resolved_pending_reporter: 'Resolved — awaiting confirmation',
  closed: 'Closed',
  reopened: 'Reopened',
  rejected: 'Rejected',
};

export const STATUS_TEXT_COLORS: Record<ComplaintStatus, string> = {
  submitted: 'text-slate-700',
  under_review: 'text-blue-700',
  assigned: 'text-indigo-700',
  in_progress: 'text-amber-700',
  resolved_pending_reporter: 'text-teal-700',
  closed: 'text-emerald-700',
  reopened: 'text-orange-700',
  rejected: 'text-rose-700',
};

export const PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  critical: 'Critical',
};

export const PRIORITY_TEXT_COLORS: Record<ComplaintPriority, string> = {
  low: 'text-slate-600',
  normal: 'text-blue-700',
  high: 'text-amber-700',
  critical: 'text-red-700',
};

export const ROLE_LABELS: Record<UserRoleName, string> = {
  student: 'Student',
  faculty: 'Faculty',
  staff: 'Staff',
  department_manager: 'Department Manager',
  admin: 'Administrator',
  grievance_officer: 'Grievance Officer',
};

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ATTACHMENTS_PER_COMPLAINT = 5;

export const SAFETY_KEYWORDS = [
  'exposed wire',
  'exposed wires',
  'live wire',
  'electric shock',
  'short circuit',
  'sparking',
  'fire',
  'smoke',
  'gas leak',
  'collapse',
  'falling ceiling',
  'structural crack',
  'serious injury',
  'bleeding',
  'medical emergency',
  'flooding near power',
  'chemical spill',
] as const;
