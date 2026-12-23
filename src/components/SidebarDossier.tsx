import { useState } from 'react';
import { Award, Bot, ExternalLink, FileText, MapPin } from 'lucide-react';
import { professorProfile } from '../data/portfolioData';

export interface SidebarDossierProps {
  onOpenCv: () => void;
  onOpenAi: () => void;
}

export function SidebarDossier({ onOpenCv, onOpenAi }: SidebarDossierProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <aside
      aria-label="Professor akademik dossyesi"
      className="w-full lg:w-[320px] xl:w-[340px] shrink-0 lg:sticky lg:top-24 lg:self-start"
    >
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        {/* Portrait with subtle hydro-cyan and magma-amber aura ring */}
        <div className="flex flex-col items-center text-center">
          <div className="relative p-1 rounded-2xl bg-gradient-to-br from-cyan-500/80 via-sky-600/50 to-amber-500/80">
            <div className="w-36 h-44 sm:w-40 sm:h-48 overflow-hidden rounded-xl bg-slate-900">
              {!imgError ? (
                <img
                  src={professorProfile.portraitUrl}
                  alt={professorProfile.fullName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 px-3">
                  <span className="font-serif text-2xl font-semibold">RA</span>
                  <span className="text-[11px] text-slate-400 mt-1">Gidrogeologiya DSc</span>
                </div>
              )}
            </div>
          </div>

          <h2 className="mt-4 font-serif text-2xl font-bold text-slate-900 tracking-tight">
            {professorProfile.fullName}
          </h2>
          <p className="mt-1 text-sm font-medium text-sky-700">{professorProfile.degree}</p>
          <p className="mt-1 text-xs text-slate-500 flex items-center justify-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{professorProfile.location}</span>
          </p>
        </div>

        <hr className="my-5 border-slate-100" />

        {/* Honors & Titles (clean editorial list, zero pills) */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-slate-500 tracking-wide">Asosiy unvonlar va maqom</p>
          <ul className="space-y-2.5 text-sm">
            {professorProfile.honors.map((honor) => (
              <li key={honor.title} className="flex items-start gap-2.5">
                <Award className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900 leading-snug">{honor.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{honor.year}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <hr className="my-5 border-slate-100" />

        {/* Quick scholarly indices */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500 tracking-wide">Ilmiy bazalar</p>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {professorProfile.scholarlyLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-slate-50 transition-colors"
              >
                <span className="font-medium text-slate-800">{link.label}</span>
                <span className="font-mono text-slate-500 flex items-center gap-1.5">
                  <span>{link.code}</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={onOpenAi}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#090D16] px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Bot className="w-4 h-4 text-cyan-400" />
            <span>AI Yordamchidan so‘rash</span>
          </button>
          <button
            type="button"
            onClick={onOpenCv}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-slate-600" />
            <span>Akademik CV (Yuklab olish)</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
