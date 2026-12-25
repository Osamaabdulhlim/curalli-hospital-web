import { AlertTriangle, CalendarCheck, Clock } from 'lucide-react';
import { PRIORITY_META, PriorityLevel } from '../curalli/types';

interface PriorityLabelProps {
  priority: PriorityLevel;
  compact?: boolean;
}

export function PriorityLabel({ priority, compact = false }: PriorityLabelProps) {
  const meta = PRIORITY_META[priority];
  const Icon =
    priority === 1 ? AlertTriangle : priority === 2 ? Clock : CalendarCheck;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
        compact ? 'text-xs' : 'text-[13px]'
      } ${meta.textClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="font-mono-code">{priority}</span>
      <span aria-hidden="true">·</span>
      <span>{meta.shortAr}</span>
    </span>
  );
}
