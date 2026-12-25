import { FormEvent, useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { Doctor, DoctorsList } from '../curalli/Doctor';
import { HighlightState, NodeSnapshot } from '../curalli/types';
import { LinkedListVisualizer } from './LinkedListVisualizer';

interface DoctorsTabProps {
  doctorsList: DoctorsList;
  doctorNodes: NodeSnapshot<Doctor>[];
  highlight: HighlightState | null;
  getPendingCountForDoctor: (id: number) => number;
  onAddDoctor: (input: {
    name: string;
    specialty: string;
    phone: string;
    room: string;
  }) => void;
  onDeleteDoctor: (id: number) => void;
  onSearchDoctorById: (id: number) => void;
}

const COMMON_SPECIALTIES = [
  'طب الطوارئ والعناية',
  'الباطنية والقلب',
  'طب الأطفال',
  'الجراحة العامة',
  'العظام والمفاصل',
  'طب الأعصاب',
  'الأمراض الجلدية',
];

export function DoctorsTab({
  doctorsList,
  doctorNodes,
  highlight,
  getPendingCountForDoctor,
  onAddDoctor,
  onDeleteDoctor,
  onSearchDoctorById,
}: DoctorsTabProps) {
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState(COMMON_SPECIALTIES[0]);
  const [phone, setPhone] = useState('');
  const [room, setRoom] = useState('');
  const [query, setQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const searchResult = useMemo(() => {
    return doctorsList.searchByQuery(query);
  }, [doctorsList, doctorNodes, query]);

  const isSearching = query.trim().length > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('يرجى إدخال اسم الطبيب.');
      return;
    }

    onAddDoctor({
      name: name.trim().replace(/^د\.\s*/, ''),
      specialty: specialty.trim() || 'طب عام',
      phone: phone.trim() || '—',
      room: room.trim() || 'غرفة 101',
    });

    setName('');
    setPhone('');
    setRoom('');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          إدارة الأطباء
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          قائمة مرتبطة أحادية (<span className="font-mono-code">DoctorsList</span>) تحفظ سجل الأطباء داخل عقد <span className="font-mono-code">DNode</span> مع مؤشرات صريحة لكل عقدة تالية.
        </p>
      </div>

      {/* Live DNode Visualizer */}
      <LinkedListVisualizer
        title="سلسلة عقد الأطباء"
        listClassName="DoctorsList"
        nodeClassName="DNode"
        idPrefix="D"
        nodes={doctorNodes}
        highlight={highlight?.structure === 'doctors' ? highlight : null}
        activeSearchMatchedIds={searchResult.matchedIds}
        isSearching={isSearching}
        emptyHint="لا يوجد أطباء مسجلون — أضف أول طبيب لإنشاء HEAD."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Doctor Form */}
        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            إضافة طبيب جديد
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تُضاف العقدة الجديدة في نهاية القائمة مع تسجيل عدد خطوات الاجتياز.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="doctor-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                اسم الطبيب
              </label>
              <input
                id="doctor-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: ريم فهد الدوسري"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="doctor-specialty"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                التخصص
              </label>
              <input
                id="doctor-specialty"
                type="text"
                list="doctor-specialties"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
              <datalist id="doctor-specialties">
                {COMMON_SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="doctor-room"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  العيادة / الغرفة
                </label>
                <input
                  id="doctor-room"
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="غرفة 204"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="doctor-phone"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  الهاتف
                </label>
                <input
                  id="doctor-phone"
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-mono-code text-right bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إدراج في DoctorsList</span>
            </button>
          </form>
        </section>

        {/* Search & Table */}
        <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث بالاسم، التخصص، المعرّف (201) أو الغرفة..."
                aria-label="بحث في قائمة الأطباء"
                className="w-full min-h-[44px] pr-9 pl-9 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-code whitespace-nowrap shrink-0">
              {isSearching
                ? `النتائج: ${searchResult.matches.length} · خطوات الفحص: ${searchResult.steps}`
                : `إجمالي العقد: ${doctorNodes.length}`}
            </div>
          </div>

          {searchResult.matches.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isSearching
                ? 'لا توجد عقد مطابقة لعبارة البحث الحالية.'
                : 'قائمة الأطباء فارغة حالياً.'}
            </div>
          ) : (
            <div className="overflow-x-auto chain-scroll">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                    <th className="py-2.5 px-4 font-medium">المعرّف</th>
                    <th className="py-2.5 px-4 font-medium">الطبيب</th>
                    <th className="py-2.5 px-4 font-medium">التخصص</th>
                    <th className="py-2.5 px-4 font-medium">الغرفة</th>
                    <th className="py-2.5 px-4 font-medium">الهاتف</th>
                    <th className="py-2.5 px-4 font-medium text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {searchResult.matches.map((d) => {
                    const pendingCount = getPendingCountForDoctor(d.id);
                    const isConfirming = pendingDeleteId === d.id;

                    return (
                      <tr
                        key={d.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-code text-xs text-teal-700 dark:text-teal-400 font-medium whitespace-nowrap">
                          D-{d.id}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          د. {d.name}
                          {pendingCount > 0 && (
                            <span className="block text-[11px] font-normal text-amber-700 dark:text-amber-400 tabular-nums">
                              لديه {pendingCount} فحص معلّق
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {d.specialty}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {d.room}
                        </td>
                        <td
                          dir="ltr"
                          className="py-3 px-4 font-mono-code text-xs text-slate-500 dark:text-slate-400 text-right whitespace-nowrap"
                        >
                          {d.phone}
                        </td>
                        <td className="py-3 px-4 text-left whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteDoctor(d.id);
                                  setPendingDeleteId(null);
                                }}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                              >
                                تأكيد الحذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="min-h-[34px] px-2 py-1 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onSearchDoctorById(d.id)}
                                title="تتبّع خطوات البحث في القائمة"
                                className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors cursor-pointer"
                              >
                                تتبّع
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (pendingCount > 0) {
                                    setPendingDeleteId(d.id);
                                  } else {
                                    onDeleteDoctor(d.id);
                                  }
                                }}
                                aria-label={`حذف الطبيب ${d.name}`}
                                className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>حذف</span>
                              </button>
                            </div>
                          )}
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
    </div>
  );
}
