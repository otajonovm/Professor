import { useEffect } from 'react';
import { Download, Printer, X } from 'lucide-react';
import {
  geologicalProjects,
  professorProfile,
  scientificPublications,
} from '../data/portfolioData';

export interface CvModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CvModal({ isOpen, onClose }: CvModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownloadText = () => {
    const lines = [
      `${professorProfile.fullName} — AKADEMIK CV`,
      `${professorProfile.degree} · ${professorProfile.primaryRole}`,
      `${professorProfile.location} · ORCID: ${professorProfile.orcid}`,
      '',
      'ASOSIY UNVONLAR:',
      ...professorProfile.honors.map((h) => `- ${h.title} (${h.year}): ${h.subtitle}`),
      '',
      'MEHNAT VA ILMIY FAOLIYAT:',
      ...professorProfile.timeline.map((t) => `- [${t.period}] ${t.role} — ${t.organization}: ${t.description}`),
      '',
      'TANLANGAN LOYIHALAR (50+ loyihadan):',
      ...geologicalProjects.slice(0, 5).map((p) => `- ${p.code}: ${p.title} (${p.region}, ${p.years})`),
      '',
      'TANLANGAN NASHRLAR (200+ nashrdan):',
      ...scientificPublications.slice(0, 5).map((pub) => `- (${pub.year}) ${pub.title}. ${pub.journalOrPublisher}. DOI: ${pub.doi}`),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Prof_Alimov_Akademik_CV.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-mono text-sky-700">AKADEMIK CV DOSSYE · ORCID {professorProfile.orcid}</p>
            <h3 id="cv-modal-title" className="font-serif text-3xl font-bold text-slate-900 mt-1">
              {professorProfile.fullName}
            </h3>
            <p className="text-sm text-slate-600">
              {professorProfile.degree} · {professorProfile.primaryRole}
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleDownloadText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CV Yuklash (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Chop etish</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="CV oynasini yopish"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-6 text-sm text-slate-700">
          <section>
            <h4 className="font-serif text-xl font-bold text-slate-900 mb-2">Ilmiy unvonlar va mukofotlar</h4>
            <ul className="space-y-2">
              {professorProfile.honors.map((h) => (
                <li key={h.title} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                  <div>
                    <span className="font-semibold text-slate-900">{h.title}</span>
                    <span className="text-slate-500"> — {h.subtitle}</span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{h.year}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h4 className="font-serif text-xl font-bold text-slate-900 mb-2">Rahbarlik va ilmiy yo‘l</h4>
            <div className="space-y-3">
              {professorProfile.timeline.map((item) => (
                <div key={item.period} className="grid grid-cols-1 sm:grid-cols-4 gap-2 border-b border-slate-100 pb-3">
                  <div className="font-mono text-xs text-sky-700 tabular-nums">{item.period}</div>
                  <div className="sm:col-span-3">
                    <p className="font-semibold text-slate-900">
                      {item.role} · <span className="font-normal text-slate-600">{item.organization}</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h4 className="font-serif text-xl font-bold text-slate-900 mb-2">Asosiy ko‘rsatkichlar</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {professorProfile.stats.map((s) => (
                <div key={s.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {s.numericTarget}
                    {s.suffix}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
