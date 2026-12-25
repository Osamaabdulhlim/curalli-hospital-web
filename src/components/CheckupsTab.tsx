import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Plus,
  Trash2,
  AlertTriangle,
  Clock,
  CalendarCheck,
} from 'lucide-react';
import { Checkup } from '../curalli/Checkup';
import { Doctor } from '../curalli/Doctor';
import { Patient } from '../curalli/Patient';
import {
  CompletedCheckup,
  HighlightState,
  NodeSnapshot,
  PRIORITY_META,
  PriorityLevel,
} from '../curalli/types';
import { LinkedListVisualizer } from './LinkedListVisualizer';
import { PriorityLabel } from './PriorityLabel';

interface CheckupsTabProps {
  checkupNodes: NodeSnapshot<Checkup>[];
  patients: Patient[];
  doctors: Doctor[];
  completedCheckups: CompletedCheckup[];
  highlight: HighlightState | null;
  onEnqueue: (input: {
    patientId: number;
    doctorId: number;
    priority: PriorityLevel;
    complaint: string;
  }) => string | null;
  onPeek: () => Checkup | null;
  onDequeue: () => Checkup | null;
  onCancel: (id: number) => void;
  onClearHistory: () => void;
  onGoToPatients: () => void;
  onGoToDoctors: () => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function CheckupsTab({
  checkupNodes,
  patients,
  doctors,
  completedCheckups,
  highlight,
  onEnqueue,
  onPeek,
  onDequeue,
  onCancel,
  onClearHistory,
  onGoToPatients,
  onGoToDoctors,
}: CheckupsTabProps) {
  const [patientId, setPatientId] = useState<string>(
    patients[0] ? String(patients[0].id) : ''
  );
  const [doctorId, setDoctorId] = useState<string>(
    doctors[0] ? String(doctors[0].id) : ''
  );
  const [priority, setPriority] = useState<PriorityLevel>(2);
  const [complaint, setComplaint] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const selectedPatientId =
    patientId && patients.some((p) => String(p.id) === patientId)
      ? patientId
      : patients[0]
      ? String(patients[0].id)
      : '';

  const selectedDoctorId =
    doctorId && doctors.some((d) => String(d.id) === doctorId)
      ? doctorId
      : doctors[0]
      ? String(doctors[0].id)
      : '';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    if (!selectedPatientId || !selectedDoctorId) {
      setErrorMsg('يرجى التأكد من وجود مريض وطبيب واحد على الأقل لإضافة فحص.');
      return;
    }

    const err = onEnqueue({
      patientId: Number(selectedPatientId),
      doctorId: Number(selectedDoctorId),
      priority,
      complaint: complaint.trim() || 'فحص عام ومتابعة',
    });

    if (err) {
      setErrorMsg(err);
    } else {
      setComplaint('');
      setFeedbackMsg(
        `أُضيف الفحص بأولوية ${PRIORITY_META[priority].labelAr} وتم ترتيبه تلقائياً في الطابور.`
      );
    }
  };

  const handlePeek = () => {
    setErrorMsg(null);
    const head = onPeek();
    if (head) {
      setFeedbackMsg(
        `معاينة الرأس O(1): الفحص التالي هو C-${head.id} للمريض ${head.patientName} (${PRIORITY_META[head.priority].shortAr}).`
      );
    } else {
      setFeedbackMsg('الطابور فارغ حالياً (HEAD == NULL).');
    }
  };

  const handleDequeue = () => {
    setErrorMsg(null);
    const served = onDequeue();
    if (served) {
      setFeedbackMsg(
        `تم إخراج وإتمام الفحص C-${served.id} للمريض ${served.patientName} في O(1).`
      );
    } else {
      setFeedbackMsg('لا توجد فحوصات معلّقة لإخراجها.');
    }
  };

  const headItem = checkupNodes[0]?.data ?? null;

  return (
    <div className="space-y-6">
      {/* Header + O(1) Queue Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            طابور أولوية الفحوصات
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            قائمة مرتبطة مرتّبة حسب الأولوية (<span className="font-mono-code">1</span> حرجة · <span className="font-mono-code">2</span> عاجلة · <span className="font-mono-code">3</span> عادية) مع حفظ ترتيب الوصول FIFO للمستوى نفسه.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePeek}
            disabled={!headItem}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>معاينة HEAD</span>
            <span className="font-mono-code text-xs text-slate-500 dark:text-slate-400">
              O(1)
            </span>
          </button>

          <button
            type="button"
            onClick={handleDequeue}
            disabled={!headItem}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>إتمام وإخراج HEAD</span>
            <span className="font-mono-code text-xs text-teal-100">O(1)</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback */}
      {feedbackMsg && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 text-sm text-teal-900 dark:text-teal-200"
        >
          {feedbackMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-sm text-rose-800 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {/* Live CNode Visualizer */}
      <LinkedListVisualizer
        title="سلسلة طابور الأولوية"
        listClassName="CheckupList"
        nodeClassName="CNode"
        idPrefix="C"
        nodes={checkupNodes}
        highlight={highlight?.structure === 'checkups' ? highlight : null}
        emptyHint="لا توجد فحوصات منتظرة — أضف فحصاً جديداً أدناه."
      />

      {/* Enqueue Form + Pending Queue Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Enqueue Form */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            حجز فحص جديد (Enqueue)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تُدرج العقدة <span className="font-mono-code">CNode</span> في الموضع الصحيح حسب الأولوية مع الحفاظ على ترتيب الوصول.
          </p>

          {patients.length === 0 || doctors.length === 0 ? (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 space-y-3">
              <p>
                {patients.length === 0 && doctors.length === 0
                  ? 'أضف مريضاً واحداً وطبيباً واحداً على الأقل لبدء حجز الفحوصات.'
                  : patients.length === 0
                  ? 'لا يوجد مرضى مسجلون حالياً في القائمة.'
                  : 'لا يوجد أطباء مسجلون حالياً في القائمة.'}
              </p>
              <div className="flex flex-wrap gap-2">
                {patients.length === 0 && (
                  <button
                    type="button"
                    onClick={onGoToPatients}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
                  >
                    الانتقال للمرضى
                  </button>
                )}
                {doctors.length === 0 && (
                  <button
                    type="button"
                    onClick={onGoToDoctors}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
                  >
                    الانتقال للأطباء
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="checkup-patient"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  المريض
                </label>
                <select
                  id="checkup-patient"
                  value={selectedPatientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      P-{p.id} · {p.name} ({p.bloodType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="checkup-doctor"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  الطبيب المعالج
                </label>
                <select
                  id="checkup-doctor"
                  value={selectedDoctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      D-{d.id} · د. {d.name} ({d.specialty})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  مستوى الأولوية
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as PriorityLevel[]).map((lvl) => {
                    const active = priority === lvl;
                    const meta = PRIORITY_META[lvl];
                    const Icon =
                      lvl === 1
                        ? AlertTriangle
                        : lvl === 2
                        ? Clock
                        : CalendarCheck;

                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setPriority(lvl)}
                        className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                          active
                            ? `${meta.bgSoftClass} ${meta.borderClass} ${meta.textClass} ring-1 ring-current`
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {lvl} · {meta.shortAr}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {PRIORITY_META[priority].descAr}
                </p>
              </div>

              <div>
                <label
                  htmlFor="checkup-complaint"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  الشكوى الطبية أو الملاحظة
                </label>
                <textarea
                  id="checkup-complaint"
                  rows={2}
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="مثال: ألم حاد في الصدر، متابعة دورية، ارتفاع حرارة..."
                  className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>إضافة إلى طابور الأولوية</span>
              </button>
            </form>
          )}
        </section>

        {/* Pending Checkups Table */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              قائمة الانتظار المعلّقة
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {checkupNodes.length} فحص
            </span>
          </div>

          {checkupNodes.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              طابور الفحوصات فارغ حالياً. يمكنك إضافة موعد جديد من النموذج المجاور.
            </div>
          ) : (
            <div className="overflow-x-auto chain-scroll">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                    <th className="py-2.5 px-4 font-medium">المعرّف</th>
                    <th className="py-2.5 px-4 font-medium">الأولوية</th>
                    <th className="py-2.5 px-4 font-medium">المريض / الطبيب</th>
                    <th className="py-2.5 px-4 font-medium">الشكوى</th>
                    <th className="py-2.5 px-4 font-medium text-left">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {checkupNodes.map((node, idx) => {
                    const item = node.data;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-code text-xs whitespace-nowrap">
                          <span className="text-teal-700 dark:text-teal-400 font-medium">
                            C-{item.id}
                          </span>
                          {idx === 0 && (
                            <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                              HEAD
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <PriorityLabel priority={item.priority} compact />
                        </td>
                        <td className="py-3 px-4 min-w-[160px]">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {item.patientName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            د. {item.doctorName}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                          {item.complaint}
                        </td>
                        <td className="py-3 px-4 text-left whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onCancel(item.id)}
                            aria-label={`إلغاء الفحص C-${item.id}`}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>إلغاء</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Completed Checkups History */}
      <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              سجل الفحوصات المكتملة
            </h2>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedCheckups.length}
            </span>
          </div>

          {completedCheckups.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              مسح السجل
            </button>
          )}
        </div>

        {completedCheckups.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            لم تُنجَز أي فحوصات بعد. استخدم زر «إتمام وإخراج HEAD» لخدمة الحالة الأعلى أولوية.
          </p>
        ) : (
          <div className="overflow-x-auto chain-scroll">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                  <th className="py-2.5 px-4 font-medium">المعرّف</th>
                  <th className="py-2.5 px-4 font-medium">الأولوية</th>
                  <th className="py-2.5 px-4 font-medium">المريض</th>
                  <th className="py-2.5 px-4 font-medium">الطبيب</th>
                  <th className="py-2.5 px-4 font-medium">الشكوى</th>
                  <th className="py-2.5 px-4 font-medium">وقت الإتمام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {completedCheckups.map((item) => (
                  <tr key={`${item.id}-${item.completedAt}`}>
                    <td className="py-2.5 px-4 font-mono-code text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      C-{item.id}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <PriorityLabel priority={item.priority} compact />
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {item.patientName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      د. {item.doctorName}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                      {item.complaint}
                    </td>
                    <td className="py-2.5 px-4 font-mono-code text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(item.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
