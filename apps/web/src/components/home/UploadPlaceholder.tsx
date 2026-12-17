import { FileUp } from 'lucide-react';

import { pl } from '../../i18n/pl';

/** Temporary stand-in for the drop zone (F-01), so the deployed skeleton is self-explanatory. */
export function UploadPlaceholder() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <FileUp className="size-10 text-slate-400" aria-hidden="true" />
      <p className="font-medium">{pl.upload.comingSoonTitle}</p>
      <p className="max-w-md text-sm text-slate-600">{pl.upload.comingSoonDescription}</p>
    </div>
  );
}
