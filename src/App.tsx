import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Moon,
  Stethoscope,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { CheckupsTab } from './components/CheckupsTab';
import { DoctorsTab } from './components/DoctorsTab';
import { OverviewTab } from './components/OverviewTab';
import { PatientsTab } from './components/PatientsTab';
import { Curalli } from './curalli/Curalli';
import { Gender, PriorityLevel } from './curalli/types';

type TabId = 'overview' | 'checkups' | 'patients' | 'doctors';

interface ToastState {
  tone: 'error' | 'success';
  message: string;
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'نظرة عامة', shortLabel: 'الرئيسية', icon: LayoutDashboard },
  { id: 'checkups', label: 'الفحوصات', shortLabel: 'الفحوصات', icon: ClipboardList },
  { id: 'patients', label: 'المرضى', shortLabel: 'المرضى', icon: Users },
  { id: 'doctors', label: 'الأطباء', shortLabel: 'الأطباء', icon: Stethoscope },
];

export default function App() {
  const [toast, setToast] = useState<ToastState | null>(null);

  // Synchronously construct and hydrate Curalli from localStorage on very first render
  // so no empty/demo state can ever overwrite saved user data on mount.
  const controllerRef = useRef<Curalli | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = new Curalli();
  }
  const curalli = controllerRef.current;

  const [, setRevision] = useState(0);
  const bump = () => setRevision((r) => r + 1);

  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [isDark, setIsDark] = useState<boolean>(() => curalli.theme === 'dark');

  // Wire visible storage error listener and surface any initial hydration error
  useEffect(() => {
    curalli.onStorageError = (message: string) => {
      setToast({ tone: 'error', message });
    };
    if (curalli.lastStorageError) {
      setToast({ tone: 'error', message: curalli.lastStorageError });
    }
    return () => {
      curalli.onStorageError = null;
    };
  }, [curalli]);

  // Apply Tailwind dark class cleanly to documentElement (storage save happens synchronously on toggle)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Traverse real pointer-based linked lists to build read-only UI snapshots
  const patientNodes = curalli.patients.toNodesArray();
  const doctorNodes = curalli.doctors.toNodesArray();
  const checkupNodes = curalli.checkups.toNodesArray();
  const patientsSnapshot = patientNodes.map((n) => n.data);
  const doctorsSnapshot = doctorNodes.map((n) => n.data);

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    const result = curalli.setTheme(nextDark ? 'dark' : 'light');
    if (!result.ok && result.error) {
      setToast({ tone: 'error', message: result.error });
    }
    bump();
  };

  const handleLoadDemo = () => {
    const result = curalli.loadDemoData(false);
    if (result.ok) {
      setToast({
        tone: 'success',
        message: 'تم تحميل البيانات التجريبية وحفظها محلياً بنجاح.',
      });
    }
    bump();
  };

  const handleResetAll = () => {
    const result = curalli.resetAll();
    if (result.ok) {
      setToast({
        tone: 'success',
        message: 'تم تصفير جميع القوائم وحفظ الحالة الفارغة محلياً.',
      });
    }
    bump();
  };

  const handleClearLogs = () => {
    curalli.clearConsoleLogs();
    bump();
  };

  const handleExportBackup = () => {
    try {
      const json = curalli.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `curalli-backup-${dateStamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setToast({
        tone: 'success',
        message: `تم تصدير النسخة الاحتياطية (curalli-backup-${dateStamp}.json).`,
      });
    } catch (err) {
      const message = `تعذّر تصدير ملف النسخة الاحتياطية: ${err instanceof Error ? err.message : String(err)}`;
      setToast({ tone: 'error', message });
    }
    bump();
  };

  const handleImportBackup = async (file: File) => {
    try {
      const rawText = await file.text();
      const result = curalli.importBackupJson(rawText);

      if (!result.ok) {
        setToast({
          tone: 'error',
          message: result.error ?? 'تعذّر استيراد ملف النسخة الاحتياطية.',
        });
      } else {
        if (result.theme === 'dark' || result.theme === 'light') {
          const nextDark = result.theme === 'dark';
          setIsDark(nextDark);
          document.documentElement.classList.toggle('dark', nextDark);
        }

        if (result.error) {
          setToast({ tone: 'error', message: result.error });
        } else if (result.counts) {
          setToast({
            tone: 'success',
            message: `تم استيراد ${result.counts.patients} مريض، ${result.counts.doctors} طبيب، و${result.counts.checkups} فحص معلّق بنجاح.`,
          });
        }
      }
    } catch (err) {
      setToast({
        tone: 'error',
        message: `فشلت قراءة الملف المحدد: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
    bump();
  };

  const handleAddPatient = (input: {
    name: string;
    age: number;
    gender: Gender;
    phone: string;
    bloodType: string;
  }) => {
    curalli.addPatient(input);
    bump();
  };

  const handleDeletePatient = (id: number) => {
    curalli.deletePatient(id);
    bump();
  };

  const handleSearchPatientById = (id: number) => {
    curalli.searchPatientById(id);
    bump();
  };

  const handleAddDoctor = (input: {
    name: string;
    specialty: string;
    phone: string;
    room: string;
  }) => {
    curalli.addDoctor(input);
    bump();
  };

  const handleDeleteDoctor = (id: number) => {
    curalli.deleteDoctor(id);
    bump();
  };

  const handleSearchDoctorById = (id: number) => {
    curalli.searchDoctorById(id);
    bump();
  };

  const handleEnqueueCheckup = (input: {
    patientId: number;
    doctorId: number;
    priority: PriorityLevel;
    complaint: string;
  }): string | null => {
    const res = curalli.enqueueCheckup(input);
    bump();
    return res.error ?? null;
  };

  const handlePeekCheckup = () => {
    const item = curalli.peekNextCheckup();
    bump();
    return item;
  };

  const handleDequeueCheckup = () => {
    const item = curalli.dequeueNextCheckup();
    bump();
    return item;
  };

  const handleCancelCheckup = (id: number) => {
    curalli.cancelCheckup(id);
    bump();
  };

  const handleClearHistory = () => {
    curalli.clearCompletedHistory();
    bump();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA] text-slate-900 dark:bg-[#0B1117] dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar: 3 clean zones (Brand — Nav Links — Theme Toggle) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#0F1621]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-xl font-bold tracking-tight text-teal-800 dark:text-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Curalli
          </button>

          {/* Zone 2: Desktop primary navigation (4 single-line links) */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-teal-700 dark:text-teal-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700 dark:bg-teal-400 rounded-t-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary utility toggle (Light/Dark mode) */}
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>فاتح</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>داكن</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10 space-y-5">
        {/* Visible notification banner for storage errors or backup operations */}
        {toast && (
          <div
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-sm ${
              toast.tone === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                : 'bg-teal-50 dark:bg-teal-950/45 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="leading-snug">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewTab
            patientNodes={patientNodes}
            doctorNodes={doctorNodes}
            checkupNodes={checkupNodes}
            completedCount={curalli.completedCheckups.length}
            logs={curalli.logs}
            lastHighlight={curalli.lastHighlight}
            onLoadDemo={handleLoadDemo}
            onResetAll={handleResetAll}
            onClearLogs={handleClearLogs}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'checkups' && (
          <CheckupsTab
            checkupNodes={checkupNodes}
            patients={patientsSnapshot}
            doctors={doctorsSnapshot}
            completedCheckups={curalli.completedCheckups}
            highlight={curalli.lastHighlight}
            onEnqueue={handleEnqueueCheckup}
            onPeek={handlePeekCheckup}
            onDequeue={handleDequeueCheckup}
            onCancel={handleCancelCheckup}
            onClearHistory={handleClearHistory}
            onGoToPatients={() => setActiveTab('patients')}
            onGoToDoctors={() => setActiveTab('doctors')}
          />
        )}

        {activeTab === 'patients' && (
          <PatientsTab
            patientList={curalli.patients}
            patientNodes={patientNodes}
            highlight={curalli.lastHighlight}
            getPendingCountForPatient={(id) => curalli.checkups.countByPatientId(id)}
            onAddPatient={handleAddPatient}
            onDeletePatient={handleDeletePatient}
            onSearchPatientById={handleSearchPatientById}
          />
        )}

        {activeTab === 'doctors' && (
          <DoctorsTab
            doctorsList={curalli.doctors}
            doctorNodes={doctorNodes}
            highlight={curalli.lastHighlight}
            getPendingCountForDoctor={(id) => curalli.checkups.countByDoctorId(id)}
            onAddDoctor={handleAddDoctor}
            onDeleteDoctor={handleDeleteDoctor}
            onSearchDoctorById={handleSearchDoctorById}
          />
        )}
      </main>

      {/* Quiet Footer (desktop) */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#0F1621]/60">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Curalli — نظام إدارة المستشفى وهياكل البيانات</span>
          <span className="font-mono-code">
            localStorage · Singly Linked Lists &amp; Priority Queue
          </span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-zone ergonomic navigation) */}
      <nav
        aria-label="تنقل الجوال"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-[#0F1621]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
