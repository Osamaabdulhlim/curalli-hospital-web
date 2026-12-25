import { ChangeEvent, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  RotateCcw,
  Terminal,
  Trash2,
  Upload,
  Users,
  Stethoscope,
  ClipboardList,
} from 'lucide-react';
import { Checkup } from '../curalli/Checkup';
import { Doctor } from '../curalli/Doctor';
import { Patient } from '../curalli/Patient';
import {
  HighlightState,
  NodeSnapshot,
  OperationLogEntry,
} from '../curalli/types';
import { LinkedListVisualizer } from './LinkedListVisualizer';

interface OverviewTabProps {
  patientNodes: NodeSnapshot<Patient>[];
  doctorNodes: NodeSnapshot<Doctor>[];
  checkupNodes: NodeSnapshot<Checkup>[];
  completedCount: number;
  logs: OperationLogEntry[];
  lastHighlight: HighlightState | null;
  onLoadDemo: () => void;
  onResetAll: () => void;
  onClearLogs: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onNavigateTab: (tab: 'checkups' | 'patients' | 'doctors') => void;
}

const COMPLEXITY_ROWS = [
  {
    structure: 'PatientList',
    nodeClass: 'PNode',
    operation: 'إدراج مريض في النهاية (insert)',
    best: 'O(1)',
    worst: 'O(n)',
    note: 'يجتاز السلسلة حتى آخر عقدة لربط المؤشر next',
  },
  {
    structure: 'PatientList',
    nodeClass: 'PNode',
    operation: 'بحث / حذف بالمعرّف (search / delete)',
    best: 'O(1)',
    worst: 'O(n)',
    note: 'أفضل حالة عند HEAD وأسوأ حالة عند آخر عقدة',
  },
  {
    structure: 'DoctorsList',
    nodeClass: 'DNode',
    operation: 'إدراج / بحث / حذف طبيب',
    best: 'O(1)',
    worst: 'O(n)',
    note: 'قائمة مرتبطة أحادية بمؤشرات صريحة (head -> next)',
  },
  {
    structure: 'CheckupList',
    nodeClass: 'CNode',
    operation: 'إضافة بأولوية (enqueue)',
    best: 'O(1)',
    worst: 'O(n)',
    note: 'يحفظ ترتيب FIFO عند تساوي الأولوية (<=)',
  },
  {
    structure: 'CheckupList',
    nodeClass: 'CNode',
    operation: 'معاينة الرأس (peekHead)',
    best: 'O(1)',
    worst: 'O(1)',
    note: 'وصول مباشر إلى HEAD دون تعديل القائمة',
  },
  {
    structure: 'CheckupList',
    nodeClass: 'CNode',
    operation: 'إتمام وإخراج (dequeueHead)',
    best: 'O(1)',
    worst: 'O(1)',
    note: 'تقديم المؤشر head = head.next في وقت ثابت',
  },
  {
    structure: 'CheckupList',
    nodeClass: 'CNode',
    operation: 'إلغاء فحص بالمعرّف (cancelById)',
    best: 'O(1)',
    worst: 'O(n)',
    note: 'فحص العقد وإعادة ربط مؤشر العقدة السابقة',
  },
];

export function OverviewTab({
  patientNodes,
  doctorNodes,
  checkupNodes,
  completedCount,
  logs,
  lastHighlight,
  onLoadDemo,
  onResetAll,
  onClearLogs,
  onExportBackup,
  onImportBackup,
  onNavigateTab,
}: OverviewTabProps) {
  const [previewList, setPreviewList] = useState<'checkups' | 'patients' | 'doctors'>(
    'checkups'
  );
  const [confirmingReset, setConfirmingReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
    // Reset input value so the same file can be re-imported if needed
    e.target.value = '';
  };

  const previewConfig =
    previewList === 'checkups'
      ? {
          title: 'طابور أولوية الفحوصات',
          listClassName: 'CheckupList' as const,
          nodeClassName: 'CNode' as const,
          idPrefix: 'C' as const,
          nodes: checkupNodes,
          highlight: lastHighlight?.structure === 'checkups' ? lastHighlight : null,
        }
      : previewList === 'patients'
      ? {
          title: 'سلسلة المرضى المرتبطة',
          listClassName: 'PatientList' as const,
          nodeClassName: 'PNode' as const,
          idPrefix: 'P' as const,
          nodes: patientNodes,
          highlight: lastHighlight?.structure === 'patients' ? lastHighlight : null,
        }
      : {
          title: 'سلسلة الأطباء المرتبطة',
          listClassName: 'DoctorsList' as const,
          nodeClassName: 'DNode' as const,
          idPrefix: 'D' as const,
          nodes: doctorNodes,
          highlight: lastHighlight?.structure === 'doctors' ? lastHighlight : null,
        };

  return (
    <div className="space-y-6">
      {/* Intro & Data controls */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
              لوحة إدارة المستشفى وهياكل البيانات
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              محاكاة تفاعلية مطابقة لحزمة <span className="font-mono-code text-teal-700 dark:text-teal-400">curalli</span> بلغة Java باستخدام قوائم مرتبطة أحادية وطابور أولوية مبني على المؤشرات الفعلية دون مصفوفات تخزين خلفية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setConfirmingReset(false);
                onLoadDemo();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              <span>تحميل بيانات تجريبية</span>
            </button>

            {confirmingReset ? (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmingReset(false);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  تأكيد التصفير
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>إعادة ضبط</span>
              </button>
            )}
          </div>
        </div>

        {/* Permanent JSON Backup Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <div className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-900 dark:text-slate-100">
              النسخ الاحتياطي المحلي:
            </span>{' '}
            تُحفظ البيانات تلقائياً في المتصفح ويمكنك تصدير نسخة دائمة أو استعادتها في أي وقت.
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={onExportBackup}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>تصدير البيانات (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>استيراد البيانات (JSON)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('patients')}
          className="text-right p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs sm:text-[13px]">
            <span>المرضى</span>
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {patientNodes.length}
          </p>
          <p className="mt-1 text-xs font-mono-code text-slate-500 dark:text-slate-400">
            PatientList · PNode
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('doctors')}
          className="text-right p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs sm:text-[13px]">
            <span>الأطباء</span>
            <Stethoscope className="w-4 h-4 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {doctorNodes.length}
          </p>
          <p className="mt-1 text-xs font-mono-code text-slate-500 dark:text-slate-400">
            DoctorsList · DNode
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('checkups')}
          className="text-right p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs sm:text-[13px]">
            <span>فحوصات معلّقة</span>
            <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-teal-700 dark:text-teal-400 tabular-nums">
            {checkupNodes.length}
          </p>
          <p className="mt-1 text-xs font-mono-code text-slate-500 dark:text-slate-400">
            CheckupList · Priority
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('checkups')}
          className="text-right p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs sm:text-[13px]">
            <span>فحوصات مكتملة</span>
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {completedCount}
          </p>
          <p className="mt-1 text-xs font-mono-code text-slate-500 dark:text-slate-400">
            dequeueHead · O(1)
          </p>
        </button>
      </div>

      {/* Interactive Visualizer Switcher */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            المعاينة الحيّة لسلاسل العقد
          </h2>
          <div
            role="tablist"
            aria-label="اختيار هيكل البيانات للمعاينة"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80"
          >
            {(
              [
                { id: 'checkups', label: 'الفحوصات' },
                { id: 'patients', label: 'المرضى' },
                { id: 'doctors', label: 'الأطباء' },
              ] as const
            ).map((item) => {
              const active = previewList === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPreviewList(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <LinkedListVisualizer
          title={previewConfig.title}
          listClassName={previewConfig.listClassName}
          nodeClassName={previewConfig.nodeClassName}
          idPrefix={previewConfig.idPrefix}
          nodes={previewConfig.nodes}
          highlight={previewConfig.highlight}
        />
      </div>

      {/* Console Activity Log + Big-O Complexity Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Live Terminal-Style Console Activity Log */}
        <section className="xl:col-span-6 rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] text-slate-100">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/90">
            <div className="flex items-center gap-2 min-w-0">
              <Terminal className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-100 truncate">
                سجل العمليات التفاعلي (Curalli Console)
              </h2>
            </div>
            <button
              type="button"
              onClick={onClearLogs}
              className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>مسح</span>
            </button>
          </div>

          <div className="max-h-[360px] overflow-y-auto chain-scroll divide-y divide-slate-800/80">
            {logs.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">
                لا توجد عمليات مسجّلة بعد. نفّذ أي عملية لمشاهدة الخطوات والتعقيد الزمني هنا.
              </p>
            ) : (
              logs.map((entry) => {
                const levelTone =
                  entry.level === 'success'
                    ? 'text-emerald-400'
                    : entry.level === 'warning'
                    ? 'text-amber-400'
                    : entry.level === 'error'
                    ? 'text-rose-400'
                    : 'text-sky-400';

                return (
                  <div key={entry.id} className="px-4 py-3 hover:bg-slate-900/60 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code">
                      <div className="flex items-center gap-2 text-slate-400 min-w-0">
                        <span className="tabular-nums">{entry.timestamp}</span>
                        <span aria-hidden="true">·</span>
                        <span className={levelTone}>{entry.structure}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {entry.steps !== undefined && (
                          <span className="text-slate-300 tabular-nums">
                            {entry.steps} خطوة
                          </span>
                        )}
                        <span className="text-teal-400 font-medium">
                          {entry.complexity}
                        </span>
                      </div>
                    </div>

                    <p
                      dir="ltr"
                      className="mt-1 font-mono-code text-xs text-slate-100 text-left break-all"
                    >
                      {entry.methodSignature}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      {entry.messageAr}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Big-O Time Complexity Summary Table */}
        <section className="xl:col-span-6 rounded-2xl overflow-hidden bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              ملخّص التعقيد الزمني (Big-O)
            </h2>
            <span className="font-mono-code text-xs text-slate-500 dark:text-slate-400">
              curalli.*
            </span>
          </div>

          <div className="overflow-x-auto chain-scroll">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                  <th className="py-2.5 px-4 font-medium">الهيكل</th>
                  <th className="py-2.5 px-4 font-medium">العملية</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">الأفضل</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">الأسوأ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-[13px]">
                {COMPLEXITY_ROWS.map((row) => (
                  <tr
                    key={`${row.structure}-${row.operation}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono-code text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.structure}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {row.operation}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {row.note}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 font-mono-code font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {row.best}
                    </td>
                    <td className="py-2.5 px-3 font-mono-code font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap">
                      {row.worst}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
