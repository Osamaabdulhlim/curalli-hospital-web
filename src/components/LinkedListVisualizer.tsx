import { ArrowLeft, GitCommitHorizontal } from 'lucide-react';
import { Checkup } from '../curalli/Checkup';
import { Doctor } from '../curalli/Doctor';
import { Patient } from '../curalli/Patient';
import { HighlightState, NodeSnapshot, PRIORITY_META } from '../curalli/types';
import { PriorityLabel } from './PriorityLabel';

type VisualizerNodeData = Patient | Doctor | Checkup;

interface LinkedListVisualizerProps {
  title: string;
  listClassName: 'PatientList' | 'DoctorsList' | 'CheckupList';
  nodeClassName: 'PNode' | 'DNode' | 'CNode';
  idPrefix: 'P' | 'D' | 'C';
  nodes: NodeSnapshot<VisualizerNodeData>[];
  highlight?: HighlightState | null;
  activeSearchMatchedIds?: number[];
  isSearching?: boolean;
  emptyHint?: string;
}

function isCheckup(item: VisualizerNodeData): item is Checkup {
  return 'priority' in item;
}

function isDoctor(item: VisualizerNodeData): item is Doctor {
  return 'specialty' in item && !('priority' in item);
}

export function LinkedListVisualizer({
  title,
  listClassName,
  nodeClassName,
  idPrefix,
  nodes,
  highlight,
  activeSearchMatchedIds,
  isSearching = false,
  emptyHint = 'القائمة فارغة حالياً — المؤشر HEAD يشير إلى NULL.',
}: LinkedListVisualizerProps) {
  const visitedOrder = new Map<number, number>();
  if (highlight?.visitedIds) {
    highlight.visitedIds.forEach((id, idx) => {
      if (!visitedOrder.has(id)) {
        visitedOrder.set(id, idx + 1);
      }
    });
  }

  const matchedSet = new Set<number>(
    isSearching
      ? activeSearchMatchedIds ?? []
      : highlight?.matchedIds ?? []
  );

  const activeSet = new Set<number>(isSearching ? [] : highlight?.activeIds ?? []);

  return (
    <section
      aria-label={`مخطط ${listClassName}`}
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
    >
      {/* Header row */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-code text-xs text-teal-700 dark:text-teal-400">
            {listClassName}
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            العقد: {nodes.length}
          </span>
        </div>

        {highlight && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono-code">
            <span>خطوات: {highlight.steps}</span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <span className="text-teal-700 dark:text-teal-400 font-medium">
              {highlight.complexity}
            </span>
          </div>
        )}
      </div>

      {/* Horizontal Node Chain Stage */}
      <div className="px-4 sm:px-5 py-5 bg-slate-50/70 dark:bg-[#0D141C] overflow-x-auto chain-scroll">
        <div className="flex items-center gap-2.5 min-w-max py-1">
          {/* HEAD pointer block */}
          <div className="flex flex-col items-center justify-center px-3.5 py-2.5 rounded-xl bg-teal-700 dark:bg-teal-600 text-white shrink-0">
            <span className="font-mono-code text-xs font-semibold tracking-wide">
              HEAD
            </span>
            <span className="text-[11px] text-teal-100 mt-0.5 tabular-nums">
              {nodes.length > 0 ? `${idPrefix}-${nodes[0].id}` : 'NULL'}
            </span>
          </div>

          <ArrowLeft
            className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0"
            aria-hidden="true"
          />

          {nodes.length === 0 ? (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-500 dark:text-slate-400">
              <span className="font-mono-code text-xs font-semibold text-slate-700 dark:text-slate-300">
                NULL
              </span>
              <span className="text-xs">{emptyHint}</span>
            </div>
          ) : (
            nodes.map((node, index) => {
              const data = node.data;
              const isHead = index === 0;
              const isMatched = matchedSet.has(node.id);
              const isActive = activeSet.has(node.id);
              const stepNum = !isSearching ? visitedOrder.get(node.id) : undefined;
              const checkupItem = isCheckup(data) ? data : null;
              const doctorItem = isDoctor(data) ? data : null;
              const priorityMeta = checkupItem
                ? PRIORITY_META[checkupItem.priority]
                : null;

              const ringClass = isMatched || isActive
                ? 'ring-2 ring-teal-600 dark:ring-teal-400 border-teal-500 dark:border-teal-400 animate-node-arrive'
                : stepNum
                ? 'border-amber-400/80 dark:border-amber-500/60'
                : priorityMeta
                ? `${priorityMeta.borderClass}`
                : 'border-slate-200 dark:border-slate-800';

              const dimClass =
                isSearching && !isMatched ? 'opacity-40' : 'opacity-100';

              return (
                <div key={node.id} className="flex items-center gap-2.5 shrink-0">
                  <article
                    className={`w-[228px] rounded-xl bg-white dark:bg-[#111827] border transition-all duration-200 ${ringClass} ${dimClass}`}
                  >
                    {/* Node Header: Class name + Node ID + optional traversal step */}
                    <div
                      className={`px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 rounded-t-[11px] ${
                        priorityMeta
                          ? priorityMeta.bgSoftClass
                          : 'bg-slate-50/80 dark:bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-mono-code text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {nodeClassName}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-teal-700 dark:text-teal-400 font-medium">
                          {idPrefix}-{node.id}
                        </span>
                      </div>

                      {stepNum !== undefined ? (
                        <span className="text-[11px] font-medium text-teal-700 dark:text-teal-300 tabular-nums">
                          خطوة {stepNum}
                        </span>
                      ) : isHead ? (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          الأول
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono-code text-slate-400 tabular-nums">
                          #{index}
                        </span>
                      )}
                    </div>

                    {/* Node Payload */}
                    <div className="px-3 py-2.5 space-y-1.5">
                      {checkupItem ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <PriorityLabel priority={checkupItem.priority} compact />
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {checkupItem.patientName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            د. {checkupItem.doctorName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {checkupItem.complaint}
                          </p>
                        </>
                      ) : doctorItem ? (
                        <>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            د. {doctorItem.name}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                            {doctorItem.specialty}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                            <span>{doctorItem.room}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-code" dir="ltr">
                              {doctorItem.phone}
                            </span>
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {(data as Patient).name}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 tabular-nums">
                            <span>{(data as Patient).age} سنة</span>
                            <span aria-hidden="true">·</span>
                            <span>{(data as Patient).gender}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-code font-medium">
                              {(data as Patient).bloodType}
                            </span>
                          </p>
                          <p
                            className="text-[11px] font-mono-code text-slate-500 dark:text-slate-400 truncate"
                            dir="ltr"
                          >
                            {(data as Patient).phone}
                          </p>
                        </>
                      )}
                    </div>

                    {/* Explicit `next` pointer footer */}
                    <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono-code">
                      <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                        <GitCommitHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                        next
                      </span>
                      <span
                        className={
                          node.nextId !== null
                            ? 'text-teal-700 dark:text-teal-400 font-medium'
                            : 'text-slate-400 dark:text-slate-500 font-medium'
                        }
                      >
                        {node.nextId !== null ? `${idPrefix}-${node.nextId}` : 'NULL'}
                      </span>
                    </div>
                  </article>

                  {/* Directional pointer arrow to next node (RTL points left) */}
                  <ArrowLeft
                    className={`w-5 h-5 shrink-0 transition-colors ${
                      stepNum !== undefined
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                </div>
              );
            })
          )}

          {/* NULL terminator node */}
          {nodes.length > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-500 dark:text-slate-400 shrink-0 flex flex-col items-center">
              <span className="font-mono-code text-xs font-semibold text-slate-700 dark:text-slate-300">
                NULL
              </span>
              <span className="text-[11px] mt-0.5">نهاية السلسلة</span>
            </div>
          )}
        </div>
      </div>

      {/* Latest operation traversal summary */}
      {highlight?.summaryAr && !isSearching && (
        <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>{highlight.summaryAr}</span>
          <span className="font-mono-code text-slate-400 dark:text-slate-500">
            {highlight.operation}()
          </span>
        </div>
      )}

      {isSearching && (
        <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="tabular-nums">
            نتائج التطابق الحي: {activeSearchMatchedIds?.length ?? 0} من أصل {nodes.length} عقدة مفحوصة
          </span>
          <span className="font-mono-code text-teal-700 dark:text-teal-400">O(n)</span>
        </div>
      )}
    </section>
  );
}
