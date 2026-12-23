import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { type ScientificPublication } from '../data/portfolioData';
import { generateBibTeX } from '../utils/portfolioLogic';

export interface PublicationsModalProps {
  publication: ScientificPublication | null;
  onClose: () => void;
}

export function PublicationsModal({ publication, onClose }: PublicationsModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!publication) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [publication, onClose]);

  if (!publication) return null;

  const bibtex = generateBibTeX(publication);

  const handleCopyBibTeX = async () => {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pub-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            <span>{publication.type}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{publication.year}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Iqtiboslar: {publication.citationCount}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Modalni yopish"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h3 id="pub-modal-title" className="mt-3 font-serif text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
          {publication.title}
        </h3>

        <p className="mt-2 text-sm text-slate-700">
          <span className="font-semibold">Mualliflar:</span> {publication.authors}
        </p>
        <p className="mt-1 text-sm text-slate-600">{publication.journalOrPublisher}</p>
        <p className="mt-1 text-xs font-mono text-sky-700">DOI: {publication.doi}</p>

        <hr className="my-5 border-slate-100" />

        <div>
          <h4 className="text-sm font-semibold text-slate-900">Annotatsiya</h4>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{publication.abstract}</p>
        </div>

        <div className="mt-4 text-xs text-slate-500">
          Kalit so‘zlar: {publication.keywords.join(' · ')}
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-xs font-semibold text-slate-700">BibTeX iqtibos</span>
            <button
              type="button"
              onClick={handleCopyBibTeX}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-cyan-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'BibTeX nusxalandi' : 'BibTeX nusxalash'}</span>
            </button>
          </div>
          <pre className="rounded-xl bg-slate-950 text-slate-200 p-4 text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
            {bibtex}
          </pre>
        </div>
      </div>
    </div>
  );
}
