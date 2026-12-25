import { Checkup, CheckupList } from './Checkup';
import { Doctor, DoctorsList } from './Doctor';
import { Patient, PatientList } from './Patient';
import {
  CompletedCheckup,
  Gender,
  HighlightState,
  LogLevel,
  OperationLogEntry,
  PRIORITY_META,
  PersistResult,
  PriorityLevel,
  SerializedCuralliState,
  StructureName,
} from './types';

export const STORAGE_KEY = 'curalli_hospital_ds_v1';
export const INIT_FLAG_KEY = 'curalli_initialized_v1';
export const THEME_STORAGE_KEY = 'curalli_theme_v1';
const SCHEMA_VERSION = 1;
const MAX_LOGS = 80;

function formatTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function makeLogId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === 'QuotaExceededError') {
      return 'امتلأت مساحة التخزين المحلية (QuotaExceededError).';
    }
    return err.message || err.name;
  }
  return String(err);
}

function isValidPriority(value: unknown): value is PriorityLevel {
  return value === 1 || value === 2 || value === 3;
}

function normalizeGender(value: unknown): Gender {
  return value === 'أنثى' ? 'أنثى' : 'ذكر';
}

function computeNextId(ids: number[], candidate: number | undefined, fallback: number): number {
  const maxExisting = ids.length > 0 ? Math.max(...ids) : fallback - 1;
  const safeCandidate =
    typeof candidate === 'number' && Number.isFinite(candidate)
      ? Math.floor(candidate)
      : fallback;
  return Math.max(safeCandidate, maxExisting + 1, fallback);
}

/**
 * Mirrors Java main controller class curalli.Curalli
 * Manages PatientList, DoctorsList, CheckupList, completed history,
 * Console Activity Log, synchronous localStorage persistence, and JSON backups.
 */
export class Curalli {
  public readonly patients = new PatientList();
  public readonly doctors = new DoctorsList();
  public readonly checkups = new CheckupList();
  public completedCheckups: CompletedCheckup[] = [];
  public logs: OperationLogEntry[] = [];
  public lastHighlight: HighlightState | null = null;

  public nextPatientId = 101;
  public nextDoctorId = 201;
  public nextCheckupId = 301;
  public theme: 'light' | 'dark' = 'light';

  public isHydrated = false;
  public initialized = false;
  public lastStorageError: string | null = null;
  public onStorageError: ((message: string) => void) | null = null;

  constructor(onStorageError?: (message: string) => void) {
    if (onStorageError) {
      this.onStorageError = onStorageError;
    }

    // Read theme synchronously before hydration
    this.theme = this.readThemeSync();

    // Synchronous hydration during initial state construction prevents
    // empty/demo state from EVER overwriting saved localStorage data on mount.
    const hydrationStatus = this.restoreFromStorageSync();
    this.isHydrated = true;

    if (hydrationStatus === 'first-visit') {
      this.loadDemoData(true);
    } else if (hydrationStatus === 'corrupted') {
      this.initialized = true;
      // Preserve any existing raw key; notify user explicitly without wiping data.
      this.pushLog(
        'Curalli',
        'تحذير استعادة البيانات',
        'localStorage.getItem(STORAGE_KEY)',
        'تعذّر قراءة البيانات المحفوظة بسبب تلف التنسيق. يمكنك استيراد نسخة احتياطية JSON أو تحميل بيانات تجريبية.',
        'O(1)',
        'error',
        1
      );
    }
  }

  private readThemeSync(): 'light' | 'dark' {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  private pushLog(
    structure: StructureName,
    action: string,
    methodSignature: string,
    messageAr: string,
    complexity: string,
    level: LogLevel,
    steps?: number
  ): void {
    const entry: OperationLogEntry = {
      id: makeLogId(),
      timestamp: formatTime(),
      structure,
      action,
      methodSignature,
      messageAr,
      steps,
      complexity,
      level,
    };
    this.logs = [entry, ...this.logs].slice(0, MAX_LOGS);
  }

  public addPatient(input: {
    name: string;
    age: number;
    gender: Gender;
    phone: string;
    bloodType: string;
  }): { patient: Patient; steps: number; position: number; persistResult: PersistResult } {
    const id = this.nextPatientId++;
    const patient = new Patient(
      id,
      input.name.trim(),
      input.age,
      input.gender,
      input.phone.trim(),
      input.bloodType
    );
    const result = this.patients.insert(patient);

    this.lastHighlight = {
      structure: 'patients',
      operation: 'insert',
      visitedIds: result.visitedIds,
      activeIds: [id],
      matchedIds: [id],
      steps: result.steps,
      complexity: result.complexity,
      summaryAr: `تم إدراج PNode(P-${id}) في الموضع ${result.position} بعد ${result.steps} خطوة (${result.complexity}).`,
    };

    this.pushLog(
      'PatientList',
      'إدراج مريض',
      `patients.insert(new Patient(${id}, "${patient.name}"))`,
      `أُضيف المريض ${patient.name} (P-${id}) في نهاية القائمة عند الموضع ${result.position}.`,
      result.complexity,
      'success',
      result.steps
    );

    const persistResult = this.persist();
    return { patient, steps: result.steps, position: result.position, persistResult };
  }

  public searchPatientById(id: number) {
    const result = this.patients.searchById(id);

    this.lastHighlight = {
      structure: 'patients',
      operation: 'searchById',
      visitedIds: result.visitedIds,
      activeIds: result.found ? [result.found.id] : [],
      matchedIds: result.found ? [result.found.id] : [],
      steps: result.steps,
      complexity: result.complexity,
      summaryAr: result.found
        ? `تم العثور على P-${id} (${result.found.name}) بعد اجتياز ${result.steps} عقدة (${result.complexity}).`
        : `لم يُعثر على P-${id} بعد فحص ${result.visitedIds.length} عقدة (${result.complexity}).`,
    };

    this.pushLog(
      'PatientList',
      'بحث بالمعرّف',
      `patients.searchById(${id})`,
      result.found
        ? `وُجد المريض ${result.found.name} (P-${id}).`
        : `المريض رقم P-${id} غير موجود في القائمة.`,
      result.complexity,
      result.found ? 'info' : 'warning',
      result.steps
    );

    this.persist();
    return result;
  }

  public deletePatient(id: number) {
    const result = this.patients.deleteById(id);

    if (result.deleted) {
      this.lastHighlight = {
        structure: 'patients',
        operation: 'deleteById',
        visitedIds: result.visitedIds,
        activeIds: result.nextId ? [result.nextId] : [],
        matchedIds: [],
        steps: result.steps,
        complexity: result.complexity,
        summaryAr: `حُذفت العقدة P-${id} وأُعيد ربط المؤشر ${
          result.previousId ? `P-${result.previousId}.next` : 'HEAD'
        } ← ${result.nextId ? `P-${result.nextId}` : 'NULL'}.`,
      };
      this.pushLog(
        'PatientList',
        'حذف مريض',
        `patients.deleteById(${id})`,
        `تم حذف المريض ${result.deleted.name} (P-${id}) وإعادة ربط المؤشر إلى ${
          result.nextId ? `P-${result.nextId}` : 'NULL'
        }.`,
        result.complexity,
        'warning',
        result.steps
      );
    } else {
      this.pushLog(
        'PatientList',
        'حذف مريض',
        `patients.deleteById(${id})`,
        `تعذّر الحذف: المريض P-${id} غير موجود.`,
        result.complexity,
        'error',
        result.steps
      );
    }

    this.persist();
    return result;
  }

  public addDoctor(input: {
    name: string;
    specialty: string;
    phone: string;
    room: string;
  }): { doctor: Doctor; steps: number; position: number; persistResult: PersistResult } {
    const id = this.nextDoctorId++;
    const doctor = new Doctor(
      id,
      input.name.trim(),
      input.specialty.trim(),
      input.phone.trim(),
      input.room.trim()
    );
    const result = this.doctors.insert(doctor);

    this.lastHighlight = {
      structure: 'doctors',
      operation: 'insert',
      visitedIds: result.visitedIds,
      activeIds: [id],
      matchedIds: [id],
      steps: result.steps,
      complexity: result.complexity,
      summaryAr: `تم إدراج DNode(D-${id}) في الموضع ${result.position} بعد ${result.steps} خطوة (${result.complexity}).`,
    };

    this.pushLog(
      'DoctorsList',
      'إدراج طبيب',
      `doctors.insert(new Doctor(${id}, "${doctor.name}"))`,
      `أُضيف د. ${doctor.name} (${doctor.specialty} · D-${id}) في الموضع ${result.position}.`,
      result.complexity,
      'success',
      result.steps
    );

    const persistResult = this.persist();
    return { doctor, steps: result.steps, position: result.position, persistResult };
  }

  public searchDoctorById(id: number) {
    const result = this.doctors.searchById(id);

    this.lastHighlight = {
      structure: 'doctors',
      operation: 'searchById',
      visitedIds: result.visitedIds,
      activeIds: result.found ? [result.found.id] : [],
      matchedIds: result.found ? [result.found.id] : [],
      steps: result.steps,
      complexity: result.complexity,
      summaryAr: result.found
        ? `تم العثور على D-${id} (${result.found.name}) بعد اجتياز ${result.steps} عقدة (${result.complexity}).`
        : `لم يُعثر على D-${id} بعد فحص ${result.visitedIds.length} عقدة (${result.complexity}).`,
    };

    this.pushLog(
      'DoctorsList',
      'بحث بالمعرّف',
      `doctors.searchById(${id})`,
      result.found
        ? `وُجد الطبيب ${result.found.name} (D-${id}).`
        : `الطبيب رقم D-${id} غير موجود في القائمة.`,
      result.complexity,
      result.found ? 'info' : 'warning',
      result.steps
    );

    this.persist();
    return result;
  }

  public deleteDoctor(id: number) {
    const result = this.doctors.deleteById(id);

    if (result.deleted) {
      this.lastHighlight = {
        structure: 'doctors',
        operation: 'deleteById',
        visitedIds: result.visitedIds,
        activeIds: result.nextId ? [result.nextId] : [],
        matchedIds: [],
        steps: result.steps,
        complexity: result.complexity,
        summaryAr: `حُذفت العقدة D-${id} وأُعيد ربط المؤشر ${
          result.previousId ? `D-${result.previousId}.next` : 'HEAD'
        } ← ${result.nextId ? `D-${result.nextId}` : 'NULL'}.`,
      };
      this.pushLog(
        'DoctorsList',
        'حذف طبيب',
        `doctors.deleteById(${id})`,
        `تم حذف ${result.deleted.name} (D-${id}) وإعادة ربط المؤشر إلى ${
          result.nextId ? `D-${result.nextId}` : 'NULL'
        }.`,
        result.complexity,
        'warning',
        result.steps
      );
    } else {
      this.pushLog(
        'DoctorsList',
        'حذف طبيب',
        `doctors.deleteById(${id})`,
        `تعذّر الحذف: الطبيب D-${id} غير موجود.`,
        result.complexity,
        'error',
        result.steps
      );
    }

    this.persist();
    return result;
  }

  public enqueueCheckup(input: {
    patientId: number;
    doctorId: number;
    priority: PriorityLevel;
    complaint: string;
  }): { checkup: Checkup | null; error?: string; steps?: number; position?: number } {
    const pSearch = this.patients.searchById(input.patientId);
    if (!pSearch.found) {
      return { checkup: null, error: 'المريض المحدد غير موجود في القائمة.' };
    }
    const dSearch = this.doctors.searchById(input.doctorId);
    if (!dSearch.found) {
      return { checkup: null, error: 'الطبيب المحدد غير موجود في القائمة.' };
    }

    const id = this.nextCheckupId++;
    const checkup = new Checkup(
      id,
      pSearch.found.id,
      pSearch.found.name,
      dSearch.found.id,
      dSearch.found.name,
      dSearch.found.specialty,
      input.priority,
      input.complaint.trim() || 'فحص عام ومتابعة'
    );

    const result = this.checkups.enqueue(checkup);
    const priorityInfo = PRIORITY_META[input.priority];

    this.lastHighlight = {
      structure: 'checkups',
      operation: 'enqueue',
      visitedIds: result.visitedIds,
      activeIds: [id],
      matchedIds: [id],
      steps: result.steps,
      complexity: result.complexity,
      summaryAr: `أُدرج CNode(C-${id}) بأولوية ${priorityInfo.shortAr} في الموضع ${result.position} مع حفظ FIFO (${result.steps} خطوة · ${result.complexity}).`,
    };

    this.pushLog(
      'CheckupList',
      'إضافة للطابور',
      `checkups.enqueue(C-${id}, p=${input.priority})`,
      `حجز فحص للمريض ${pSearch.found.name} لدى ${dSearch.found.name} بأولوية ${priorityInfo.labelAr} عند الموضع ${result.position}.`,
      result.complexity,
      'success',
      result.steps
    );

    this.persist();
    return { checkup, steps: result.steps, position: result.position };
  }

  public peekNextCheckup(): Checkup | null {
    const result = this.checkups.peekHead();

    if (result.item) {
      this.lastHighlight = {
        structure: 'checkups',
        operation: 'peek',
        visitedIds: [result.item.id],
        activeIds: [result.item.id],
        matchedIds: [result.item.id],
        steps: 1,
        complexity: 'O(1)',
        summaryAr: `معاينة HEAD في خطوة واحدة O(1): الفحص التالي هو C-${result.item.id} (${result.item.patientName}).`,
      };
      this.pushLog(
        'CheckupList',
        'معاينة الرأس',
        `checkups.peekHead() -> C-${result.item.id}`,
        `أقرب حالة مستحقة: ${result.item.patientName} (أولوية ${PRIORITY_META[result.item.priority].shortAr}).`,
        'O(1)',
        'info',
        1
      );
    } else {
      this.pushLog(
        'CheckupList',
        'معاينة الرأس',
        'checkups.peekHead() -> null',
        'طابور الفحوصات فارغ حالياً (HEAD == NULL).',
        'O(1)',
        'warning',
        1
      );
    }

    this.persist();
    return result.item;
  }

  public dequeueNextCheckup(): Checkup | null {
    const result = this.checkups.dequeueHead();

    if (result.item) {
      const completed: CompletedCheckup = {
        ...result.item.serialize(),
        completedAt: new Date().toISOString(),
        dequeuedSteps: result.steps,
      };
      this.completedCheckups = [completed, ...this.completedCheckups];

      this.lastHighlight = {
        structure: 'checkups',
        operation: 'dequeue',
        visitedIds: result.newHeadId ? [result.newHeadId] : [],
        activeIds: result.newHeadId ? [result.newHeadId] : [],
        matchedIds: [],
        steps: 1,
        complexity: 'O(1)',
        summaryAr: `تم إخراج C-${result.item.id} (${result.item.patientName}) في O(1). المؤشر HEAD يشير الآن إلى ${
          result.newHeadId ? `C-${result.newHeadId}` : 'NULL'
        }.`,
      };

      this.pushLog(
        'CheckupList',
        'إتمام وإخراج',
        `checkups.dequeueHead() -> C-${result.item.id}`,
        `أُتمّ فحص ${result.item.patientName} وأُضيف إلى السجل. HEAD الجديد: ${
          result.newHeadId ? `C-${result.newHeadId}` : 'NULL'
        }.`,
        'O(1)',
        'success',
        1
      );
    } else {
      this.pushLog(
        'CheckupList',
        'إتمام وإخراج',
        'checkups.dequeueHead() -> null',
        'لا توجد فحوصات معلّقة لإخراجها من الطابور.',
        'O(1)',
        'warning',
        1
      );
    }

    this.persist();
    return result.item;
  }

  public cancelCheckup(id: number) {
    const result = this.checkups.cancelById(id);

    if (result.deleted) {
      this.lastHighlight = {
        structure: 'checkups',
        operation: 'cancelById',
        visitedIds: result.visitedIds,
        activeIds: result.nextId ? [result.nextId] : [],
        matchedIds: [],
        steps: result.steps,
        complexity: result.complexity,
        summaryAr: `أُلغي الفحص C-${id} وأُعيد ربط المؤشر ${
          result.previousId ? `C-${result.previousId}.next` : 'HEAD'
        } ← ${result.nextId ? `C-${result.nextId}` : 'NULL'}.`,
      };

      this.pushLog(
        'CheckupList',
        'إلغاء فحص',
        `checkups.cancelById(${id})`,
        `أُلغي موعد المريض ${result.deleted.patientName} (C-${id}) من طابور الأولوية.`,
        result.complexity,
        'warning',
        result.steps
      );
    } else {
      this.pushLog(
        'CheckupList',
        'إلغاء فحص',
        `checkups.cancelById(${id})`,
        `تعذّر الإلغاء: الفحص C-${id} غير موجود.`,
        result.complexity,
        'error',
        result.steps
      );
    }

    this.persist();
    return result;
  }

  public clearCompletedHistory(): void {
    const count = this.completedCheckups.length;
    this.completedCheckups = [];
    this.pushLog(
      'Curalli',
      'مسح السجل المكتمل',
      'history.clear()',
      `تم مسح ${count} سجل من الفحوصات المكتملة.`,
      'O(1)',
      'info',
      1
    );
    this.persist();
  }

  public clearConsoleLogs(): void {
    this.logs = [];
    this.pushLog(
      'Curalli',
      'تنظيف السجل',
      'console.clear()',
      'تم تنظيف سجل العمليات التفاعلي.',
      'O(1)',
      'info',
      1
    );
    this.persist();
  }

  public setTheme(theme: 'light' | 'dark'): PersistResult {
    this.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (err) {
      const msg = `تعذّر حفظ تفضيل المظهر في localStorage: ${extractErrorMessage(err)}`;
      this.lastStorageError = msg;
      this.pushLog(
        'Curalli',
        'خطأ في التخزين',
        'localStorage.setItem(THEME_STORAGE_KEY)',
        msg,
        'O(1)',
        'error',
        1
      );
      this.onStorageError?.(msg);
      return { ok: false, error: msg };
    }
    return this.persist();
  }

  /**
   * Loads realistic Arabic sample records (3 patients, 2 doctors, 3 checkups with mixed priorities).
   * Should only run on very first visit OR when explicitly clicked by the user.
   */
  public loadDemoData(isInitialBoot = false): PersistResult {
    this.patients.clear();
    this.doctors.clear();
    this.checkups.clear();
    this.completedCheckups = [];
    this.logs = [];
    this.nextPatientId = 101;
    this.nextDoctorId = 201;
    this.nextCheckupId = 301;
    this.initialized = true;

    const p1 = new Patient(this.nextPatientId++, 'أحمد سالم العتيبي', 42, 'ذكر', '0504128891', 'O+');
    const p2 = new Patient(this.nextPatientId++, 'نورة خالد المنصور', 29, 'أنثى', '0557834120', 'A+');
    const p3 = new Patient(this.nextPatientId++, 'يوسف إبراهيم الحربي', 58, 'ذكر', '0549013347', 'B-');

    this.patients.insert(p1);
    this.patients.insert(p2);
    this.patients.insert(p3);

    const d1 = new Doctor(this.nextDoctorId++, 'سارة عبدالله الغامدي', 'طب الطوارئ والعناية', '0501122334', 'غرفة 102');
    const d2 = new Doctor(this.nextDoctorId++, 'طارق محمد الزهراني', 'الباطنية والقلب', '0556677889', 'غرفة 205');

    this.doctors.insert(d1);
    this.doctors.insert(d2);

    // Enqueue in intentionally unsorted order (3, 1, 2) to demonstrate sorted priority insertion
    const c1 = new Checkup(
      this.nextCheckupId++,
      p2.id,
      p2.name,
      d2.id,
      d2.name,
      d2.specialty,
      3,
      'متابعة دورية ونتائج تحاليل الدم'
    );
    const c2 = new Checkup(
      this.nextCheckupId++,
      p3.id,
      p3.name,
      d1.id,
      d1.name,
      d1.specialty,
      1,
      'ألم حاد في الصدر وضيق في التنفس'
    );
    const c3 = new Checkup(
      this.nextCheckupId++,
      p1.id,
      p1.name,
      d1.id,
      d1.name,
      d1.specialty,
      2,
      'ارتفاع شديد في درجة الحرارة منذ الصباح'
    );

    this.checkups.enqueue(c1);
    this.checkups.enqueue(c2);
    this.checkups.enqueue(c3);

    this.lastHighlight = {
      structure: 'checkups',
      operation: 'demo',
      visitedIds: [c2.id, c3.id, c1.id],
      activeIds: [c2.id],
      matchedIds: [c2.id],
      steps: 3,
      complexity: 'O(n)',
      summaryAr: 'تم ترتيب طابور الأولوية تلقائياً: C-302 (حرجة) ← C-303 (عاجلة) ← C-301 (عادية).',
    };

    this.pushLog(
      'Curalli',
      isInitialBoot ? 'تهيئة النظام' : 'تحميل بيانات تجريبية',
      'Curalli.loadDemoData()',
      'تم تحميل 3 مرضى، وطبيبين، و3 فحوصات بأولويات مختلفة مع الترتيب التلقائي.',
      'O(n)',
      'success',
      3
    );
    this.pushLog(
      'CheckupList',
      'إدراج بأولوية',
      `checkups.enqueue(C-${c3.id}, p=2)`,
      `أُدرجت الحالة العاجلة (${p1.name}) بين الحرجة والعادية.`,
      'O(n)',
      'info',
      1
    );
    this.pushLog(
      'CheckupList',
      'إدراج في الرأس',
      `checkups.enqueue(C-${c2.id}, p=1)`,
      `تصدّرت الحالة الحرجة (${p3.name}) إلى HEAD مباشرة في O(1).`,
      'O(1)',
      'info',
      1
    );
    this.pushLog(
      'CheckupList',
      'إدراج بأولوية',
      `checkups.enqueue(C-${c1.id}, p=3)`,
      `أُضيف الفحص العادي (${p2.name}) إلى الطابور.`,
      'O(1)',
      'info',
      1
    );

    return this.persist();
  }

  /**
   * Empties all lists and resets counters while keeping `initialized = true`
   * so reopening the app preserves the user's intentionally empty state.
   */
  public resetAll(): PersistResult {
    this.patients.clear();
    this.doctors.clear();
    this.checkups.clear();
    this.completedCheckups = [];
    this.nextPatientId = 101;
    this.nextDoctorId = 201;
    this.nextCheckupId = 301;
    this.lastHighlight = null;
    this.initialized = true;

    this.logs = [];
    this.pushLog(
      'Curalli',
      'إعادة ضبط كاملة',
      'Curalli.resetAll()',
      'أُفرغت جميع القوائم المرتبطة وأُعيدت المؤشرات إلى NULL والعدّادات إلى البداية مع حفظ حالة التهيئة.',
      'O(1)',
      'warning',
      1
    );

    return this.persist();
  }

  /**
   * Safe plain-object serialization strictly calling `.toArray()` on each linked list.
   * Never serializes raw Node pointers directly.
   */
  public serialize(): SerializedCuralliState {
    return {
      schemaVersion: SCHEMA_VERSION,
      initialized: true,
      savedAt: new Date().toISOString(),
      theme: this.theme,
      patients: this.patients.toArray(),
      doctors: this.doctors.toArray(),
      checkups: this.checkups.toArray(),
      completedCheckups: this.completedCheckups.map((item) => ({ ...item })),
      logs: this.logs.map((entry) => ({ ...entry })),
      counters: {
        nextPatientId: this.nextPatientId,
        nextDoctorId: this.nextDoctorId,
        nextCheckupId: this.nextCheckupId,
      },
    };
  }

  public exportBackupJson(): string {
    const payload = this.serialize();
    const json = JSON.stringify(payload, null, 2);

    this.pushLog(
      'Curalli',
      'تصدير نسخة احتياطية',
      'Curalli.exportBackupJson()',
      `تم تصدير ${payload.patients.length} مريض، ${payload.doctors.length} طبيب، ${payload.checkups.length} فحص معلّق، و${payload.completedCheckups.length} مكتمل.`,
      'O(n)',
      'success',
      payload.patients.length + payload.doctors.length + payload.checkups.length
    );
    this.persist();

    return json;
  }

  public importBackupJson(rawJson: string): {
    ok: boolean;
    error?: string;
    counts?: { patients: number; doctors: number; checkups: number; completed: number };
    theme?: 'light' | 'dark';
  } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch (err) {
      const msg = `ملف JSON غير صالح: ${extractErrorMessage(err)}`;
      this.pushLog('Curalli', 'فشل الاستيراد', 'Curalli.importBackupJson()', msg, 'O(1)', 'error', 1);
      this.persist();
      return { ok: false, error: msg };
    }

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray((parsed as SerializedCuralliState).patients) ||
      !Array.isArray((parsed as SerializedCuralliState).doctors) ||
      !Array.isArray((parsed as SerializedCuralliState).checkups)
    ) {
      const msg = 'بنية الملف غير متوافقة مع نسخة Curalli الاحتياطية (تأكد من وجود patients وdoctors وcheckups).';
      this.pushLog('Curalli', 'فشل الاستيراد', 'Curalli.importBackupJson()', msg, 'O(1)', 'error', 1);
      this.persist();
      return { ok: false, error: msg };
    }

    const data = parsed as Partial<SerializedCuralliState>;
    const counts = this.reconstructFromParsed(data);
    this.initialized = true;

    if (data.theme === 'dark' || data.theme === 'light') {
      this.theme = data.theme;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, data.theme);
      } catch (err) {
        this.onStorageError?.(`تعذّر حفظ المظهر: ${extractErrorMessage(err)}`);
      }
    }

    this.lastHighlight = {
      structure: 'checkups',
      operation: 'import',
      visitedIds: this.checkups.toArray().map((c) => c.id),
      activeIds: this.checkups.head ? [this.checkups.head.data.id] : [],
      matchedIds: [],
      steps: counts.patients + counts.doctors + counts.checkups,
      complexity: 'O(n)',
      summaryAr: `تمت استعادة البيانات وإعادة بناء القوائم المرتبطة (${counts.patients} مريض، ${counts.doctors} طبيب، ${counts.checkups} فحص معلّق).`,
    };

    this.pushLog(
      'Curalli',
      'استيراد نسخة احتياطية',
      'Curalli.importBackupJson()',
      `تم استيراد ${counts.patients} مريض، ${counts.doctors} طبيب، ${counts.checkups} فحص معلّق، و${counts.completed} مكتمل بنجاح.`,
      'O(n)',
      'success',
      counts.patients + counts.doctors + counts.checkups
    );

    const persistResult = this.persist();
    if (!persistResult.ok) {
      return {
        ok: true,
        error: `تم الاستيراد في الذاكرة لكن فشل الحفظ في المتصفح: ${persistResult.error}`,
        counts,
        theme: this.theme,
      };
    }

    return { ok: true, counts, theme: this.theme };
  }

  /**
   * Synchronously persists the serialized plain object to localStorage.
   * Logs and reports any failure visibly instead of swallowing exceptions.
   */
  public persist(): PersistResult {
    try {
      const payload = this.serialize();
      const serializedJson = JSON.stringify(payload);
      localStorage.setItem(STORAGE_KEY, serializedJson);
      localStorage.setItem(INIT_FLAG_KEY, 'true');
      this.initialized = true;
      this.lastStorageError = null;
      return { ok: true };
    } catch (err) {
      const detail = extractErrorMessage(err);
      const msg = `فشل حفظ البيانات محلياً (localStorage): ${detail}`;
      this.lastStorageError = msg;

      this.pushLog(
        'Curalli',
        'خطأ في الحفظ المحلي',
        'localStorage.setItem(STORAGE_KEY)',
        msg,
        'O(1)',
        'error',
        1
      );
      this.onStorageError?.(msg);
      return { ok: false, error: msg };
    }
  }

  private reconstructFromParsed(parsed: Partial<SerializedCuralliState>): {
    patients: number;
    doctors: number;
    checkups: number;
    completed: number;
  } {
    this.patients.clear();
    this.doctors.clear();
    this.checkups.clear();

    const patientIds: number[] = [];
    const doctorIds: number[] = [];
    const checkupIds: number[] = [];

    for (const raw of parsed.patients ?? []) {
      if (!raw || typeof raw !== 'object') continue;
      const id = Number(raw.id);
      if (!Number.isFinite(id) || typeof raw.name !== 'string') continue;
      patientIds.push(id);
      this.patients.insert(
        new Patient(
          id,
          raw.name,
          Number.isFinite(Number(raw.age)) ? Number(raw.age) : 0,
          normalizeGender(raw.gender),
          typeof raw.phone === 'string' ? raw.phone : '—',
          typeof raw.bloodType === 'string' ? raw.bloodType : 'O+',
          typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString()
        )
      );
    }

    for (const raw of parsed.doctors ?? []) {
      if (!raw || typeof raw !== 'object') continue;
      const id = Number(raw.id);
      if (!Number.isFinite(id) || typeof raw.name !== 'string') continue;
      doctorIds.push(id);
      this.doctors.insert(
        new Doctor(
          id,
          raw.name,
          typeof raw.specialty === 'string' ? raw.specialty : 'طب عام',
          typeof raw.phone === 'string' ? raw.phone : '—',
          typeof raw.room === 'string' ? raw.room : 'غرفة 101',
          typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString()
        )
      );
    }

    for (const raw of parsed.checkups ?? []) {
      if (!raw || typeof raw !== 'object') continue;
      const id = Number(raw.id);
      if (!Number.isFinite(id)) continue;
      const priority: PriorityLevel = isValidPriority(Number(raw.priority))
        ? (Number(raw.priority) as PriorityLevel)
        : 3;
      checkupIds.push(id);
      // Using enqueue() strictly reconstructs sorted Priority Queue order with FIFO stability
      this.checkups.enqueue(
        new Checkup(
          id,
          Number(raw.patientId) || 0,
          typeof raw.patientName === 'string' ? raw.patientName : 'مريض',
          Number(raw.doctorId) || 0,
          typeof raw.doctorName === 'string' ? raw.doctorName : 'طبيب',
          typeof raw.doctorSpecialty === 'string' ? raw.doctorSpecialty : 'طب عام',
          priority,
          typeof raw.complaint === 'string' ? raw.complaint : 'فحص عام ومتابعة',
          typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString()
        )
      );
    }

    const completed: CompletedCheckup[] = [];
    for (const raw of Array.isArray(parsed.completedCheckups) ? parsed.completedCheckups : []) {
      if (!raw || typeof raw !== 'object') continue;
      const id = Number(raw.id);
      if (!Number.isFinite(id)) continue;
      checkupIds.push(id);
      completed.push({
        id,
        patientId: Number(raw.patientId) || 0,
        patientName: typeof raw.patientName === 'string' ? raw.patientName : 'مريض',
        doctorId: Number(raw.doctorId) || 0,
        doctorName: typeof raw.doctorName === 'string' ? raw.doctorName : 'طبيب',
        doctorSpecialty: typeof raw.doctorSpecialty === 'string' ? raw.doctorSpecialty : 'طب عام',
        priority: isValidPriority(Number(raw.priority))
          ? (Number(raw.priority) as PriorityLevel)
          : 3,
        complaint: typeof raw.complaint === 'string' ? raw.complaint : 'فحص عام ومتابعة',
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
        completedAt:
          typeof raw.completedAt === 'string' ? raw.completedAt : new Date().toISOString(),
        dequeuedSteps: Number(raw.dequeuedSteps) || 1,
      });
    }

    this.completedCheckups = completed;
    this.logs = Array.isArray(parsed.logs)
      ? parsed.logs.slice(0, MAX_LOGS)
      : [];

    // Ensure counters NEVER collide with any existing/imported record ID
    this.nextPatientId = computeNextId(patientIds, parsed.counters?.nextPatientId, 101);
    this.nextDoctorId = computeNextId(doctorIds, parsed.counters?.nextDoctorId, 201);
    this.nextCheckupId = computeNextId(checkupIds, parsed.counters?.nextCheckupId, 301);

    return {
      patients: this.patients.size,
      doctors: this.doctors.size,
      checkups: this.checkups.size,
      completed: this.completedCheckups.length,
    };
  }

  private restoreFromStorageSync(): 'restored' | 'first-visit' | 'corrupted' {
    let raw: string | null = null;
    let initFlag: string | null = null;

    try {
      raw = localStorage.getItem(STORAGE_KEY);
      initFlag = localStorage.getItem(INIT_FLAG_KEY);
    } catch (err) {
      const msg = `تعذّر الوصول إلى التخزين المحلي (localStorage): ${extractErrorMessage(err)}`;
      this.lastStorageError = msg;
      this.pushLog('Curalli', 'خطأ في القراءة', 'localStorage.getItem', msg, 'O(1)', 'error', 1);
      return 'corrupted';
    }

    // No saved state key and no initialized flag -> true first visit!
    if (raw === null && initFlag !== 'true') {
      return 'first-visit';
    }

    // User already initialized previously, even if STORAGE_KEY is missing/empty -> NEVER overwrite with demo data
    if (raw === null && initFlag === 'true') {
      this.initialized = true;
      return 'restored';
    }

    try {
      const parsed = JSON.parse(raw!) as Partial<SerializedCuralliState>;
      if (!parsed || typeof parsed !== 'object') {
        return 'corrupted';
      }

      if (
        !Array.isArray(parsed.patients) ||
        !Array.isArray(parsed.doctors) ||
        !Array.isArray(parsed.checkups)
      ) {
        return 'corrupted';
      }

      this.reconstructFromParsed(parsed);
      this.initialized = true;

      if (parsed.theme === 'dark' || parsed.theme === 'light') {
        // Respect explicit THEME_STORAGE_KEY if already saved separately; otherwise adopt state theme
        try {
          if (!localStorage.getItem(THEME_STORAGE_KEY)) {
            this.theme = parsed.theme;
          }
        } catch {
          this.theme = parsed.theme;
        }
      }

      return 'restored';
    } catch (err) {
      this.lastStorageError = `خطأ أثناء تحليل البيانات المحفوظة: ${extractErrorMessage(err)}`;
      return 'corrupted';
    }
  }
}
