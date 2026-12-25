export type PriorityLevel = 1 | 2 | 3;

export type Gender = 'ذكر' | 'أنثى';

export type LogLevel = 'info' | 'success' | 'warning' | 'error';

export type StructureName = 'PatientList' | 'DoctorsList' | 'CheckupList' | 'Curalli';

export interface OperationLogEntry {
  id: string;
  timestamp: string;
  structure: StructureName;
  action: string;
  methodSignature: string;
  messageAr: string;
  steps?: number;
  complexity: string;
  level: LogLevel;
}

export interface NodeSnapshot<T> {
  id: number;
  data: T;
  nextId: number | null;
}

export interface TraversalResult<T> {
  found: T | null;
  steps: number;
  visitedIds: number[];
  complexity: string;
}

export interface InsertResult {
  steps: number;
  position: number;
  visitedIds: number[];
  insertedAfterId: number | null;
  nextId: number | null;
  complexity: string;
}

export interface DeleteResult<T> {
  deleted: T | null;
  steps: number;
  visitedIds: number[];
  previousId: number | null;
  nextId: number | null;
  complexity: string;
}

export interface QuerySearchResult<T> {
  matches: T[];
  matchedIds: number[];
  visitedIds: number[];
  steps: number;
  complexity: string;
}

export interface CompletedCheckup {
  id: number;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  doctorSpecialty: string;
  priority: PriorityLevel;
  complaint: string;
  createdAt: string;
  completedAt: string;
  dequeuedSteps: number;
}

export interface SerializedPatient {
  id: number;
  name: string;
  age: number;
  gender: Gender;
  phone: string;
  bloodType: string;
  createdAt: string;
}

export interface SerializedDoctor {
  id: number;
  name: string;
  specialty: string;
  phone: string;
  room: string;
  createdAt: string;
}

export interface SerializedCheckup {
  id: number;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  doctorSpecialty: string;
  priority: PriorityLevel;
  complaint: string;
  createdAt: string;
}

export interface PersistResult {
  ok: boolean;
  error?: string;
}

export interface SerializedCuralliState {
  schemaVersion: number;
  initialized: boolean;
  savedAt: string;
  theme?: 'light' | 'dark';
  patients: SerializedPatient[];
  doctors: SerializedDoctor[];
  checkups: SerializedCheckup[];
  completedCheckups: CompletedCheckup[];
  logs: OperationLogEntry[];
  counters: {
    nextPatientId: number;
    nextDoctorId: number;
    nextCheckupId: number;
  };
}

export interface HighlightState {
  structure: 'patients' | 'doctors' | 'checkups';
  operation: string;
  visitedIds: number[];
  activeIds: number[];
  matchedIds: number[];
  steps: number;
  complexity: string;
  summaryAr: string;
}

export const PRIORITY_META: Record<
  PriorityLevel,
  {
    level: PriorityLevel;
    labelAr: string;
    shortAr: string;
    descAr: string;
    textClass: string;
    bgSoftClass: string;
    borderClass: string;
  }
> = {
  1: {
    level: 1,
    labelAr: 'حرجة (قصوى)',
    shortAr: 'حرجة',
    descAr: 'تُقدَّم فوراً إلى مقدمة الطابور',
    textClass: 'text-rose-700 dark:text-rose-300',
    bgSoftClass: 'bg-rose-50 dark:bg-rose-950/45',
    borderClass: 'border-rose-200 dark:border-rose-800/80',
  },
  2: {
    level: 2,
    labelAr: 'عاجلة',
    shortAr: 'عاجلة',
    descAr: 'بعد الحالات الحرجة وقبل العادية',
    textClass: 'text-amber-700 dark:text-amber-300',
    bgSoftClass: 'bg-amber-50 dark:bg-amber-950/45',
    borderClass: 'border-amber-200 dark:border-amber-800/80',
  },
  3: {
    level: 3,
    labelAr: 'عادية',
    shortAr: 'عادية',
    descAr: 'حسب ترتيب الوصول (FIFO)',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgSoftClass: 'bg-emerald-50 dark:bg-emerald-950/45',
    borderClass: 'border-emerald-200 dark:border-emerald-800/80',
  },
};
