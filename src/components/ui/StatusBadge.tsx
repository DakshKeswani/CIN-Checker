import { AlertCircle, CheckCircle2, HelpCircle, MinusCircle } from 'lucide-react';
import type { ValidationCategory } from '@/domain/types';

export function StatusBadge({ category }: { category: ValidationCategory }) {
  switch (category) {
    case 'valid':
      return (
        <span className="badge-valid inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Valid
        </span>
      );
    case 'invalid':
      return (
        <span className="badge-invalid inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Invalid
        </span>
      );
    case 'incomplete':
      return (
        <span className="badge-incomplete inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Incomplete
        </span>
      );
    case 'unrecognised':
    default:
      return (
        <span className="badge-unrecognised inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Unrecognised
        </span>
      );
  }
}
