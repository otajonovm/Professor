import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Layers,
  Menu,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { AnimatedCounter } from './components/AnimatedCounter';
import { AiAssistantDrawer, AiAssistantPanel } from './components/AiAssistantPanel';
import { CvModal } from './components/CvModal';
import { HydroVolcanicScene } from './components/HydroVolcanicScene';
import { PublicationsModal } from './components/PublicationsModal';
import { SidebarDossier } from './components/SidebarDossier';
import {
  ASSET_IMAGES,
  geologicalProjects,
  hydroStageSpecs,
  oilStageSpecs,
  professorProfile,
  projectCategoryCounts,
  publicationTypeCounts,
  researchMatchTopics,
  sceneModeSpecs,
  scientificPublications,
  type ProjectCategory,
  type PublicationType,
  type SceneModeId,
  type ScientificPublication,
} from './data/portfolioData';
import {
  filterProjects,
  filterPublications,
  generateBibTeX,
  matchResearchTopic,
  validateContactForm,
  type YearFilter,
} from './utils/portfolioLogic';

const PROJECT_CATEGORIES: Array<ProjectCategory | 'Barchasi'> = [
  'Barchasi',
  'Gidrogeologiya',
  'Geotermiya va Vulqonologiya',
  'Ekologiya',
  'Sanoat va Kon loyihalari',
];

const PUBLICATION_TYPES: Array<PublicationType | 'Barchasi'> = [
  'Barchasi',
  'Monografiya',
  'Xalqaro jurnal',
  'Konferensiya',
  'Patent / Atlas',
];

const YEAR_FILTERS: YearFilter[] = ['Barchasi', '2020+', '2015–2019'];

export default function App() {
  const [sceneMode, setSceneMode] = useState<SceneModeId>('hydro');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals & Drawers
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [cvModalOpen, setCvModalOpen] = useState(false);
  const [selectedPublication, setSelectedPublication] = useState<ScientificPublication | null>(null);
  const [copiedPubId, setCopiedPubId] = useState<string | null>(null);

  // AI Research Match state
  const [selectedMatchTopicId, setSelectedMatchTopicId] = useState<string>(researchMatchTopics[0].id);

  // Projects Archive filters
  const [projectCategory, setProjectCategory] = useState<ProjectCategory | 'Barchasi'>('Barchasi');
  const [projectSearch, setProjectSearch] = useState('');

  // Publications Archive filters
  const [pubType, setPubType] = useState<PublicationType | 'Barchasi'>('Barchasi');
  const [pubYearFilter, setPubYearFilter] = useState<YearFilter>('Barchasi');
  const [pubSearch, setPubSearch] = useState('');

  // Contact form state
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    organization: '',
    subject: 'Ilmiy hamkorlik va ekspertiza',
    message: '',
  });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccessRef, setContactSuccessRef] = useState<string | null>(null);

  // Image fallback states
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const markImageBroken = (key: string) => setBrokenImages((prev) => ({ ...prev, [key]: true }));

  const activeSceneSpec = sceneModeSpecs[sceneMode];

  const activeMatchTopic = useMemo(
    () => researchMatchTopics.find((t) => t.id === selectedMatchTopicId) ?? researchMatchTopics[0],
    [selectedMatchTopicId],
  );

  const researchMatchResult = useMemo(
    () => matchResearchTopic(activeMatchTopic, geologicalProjects, scientificPublications),
    [activeMatchTopic],
  );

  const filteredProjects = useMemo(
    () => filterProjects(geologicalProjects, projectCategory, projectSearch),
    [projectCategory, projectSearch],
  );

  const filteredPublications = useMemo(
    () => filterPublications(scientificPublications, pubType, pubYearFilter, pubSearch),
    [pubType, pubYearFilter, pubSearch],
  );

  const handleQuickBibCopy = async (pub: ScientificPublication) => {
    try {
      await navigator.clipboard.writeText(generateBibTeX(pub));
    } catch {
      // Clipboard API may be unavailable in restricted frames
    }
    setCopiedPubId(pub.id);
    window.setTimeout(() => setCopiedPubId((curr) => (curr === pub.id ? null : curr)), 2000);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccessRef(null);

    const validationError = validateContactForm(contactForm);
    if (validationError) {
      setContactError(validationError);
      return;
    }

    setContactSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactError(data?.message || 'Murojaatni yuborishda xatolik yuz berdi.');
      } else {
        setContactSuccessRef(data.referenceId || 'HG-OK');
        setContactForm({
          name: '',
          email: '',
          organization: '',
          subject: 'Ilmiy hamkorlik va ekspertiza',
          message: '',
        });
      }
    } catch {
      setContactError('Server bilan bog‘lanishda xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
        {/* Strict 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-40 bg-[#090D16] border-b border-slate-800 text-white no-print">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <a
              href="#top"
              className="font-serif text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              {professorProfile.shortBrand}
            </a>

            {/* Zone 2: 5 concise single-line nav links */}
            <nav aria-label="Asosiy navigatsiya" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
              <a href="#biography" className="hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
                Biografiya
              </a>
              <a href="#explorer" className="hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
                3D Tahlil
              </a>
              <a href="#projects" className="hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
                Loyihalar
              </a>
              <a href="#publications" className="hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
                Nashrlar
              </a>
              <a href="#ai-collaboration" className="hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
                Hamkorlik
              </a>
            </nav>

            {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Yordamchi</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Mobil menyuni ochish"
                aria-expanded={mobileMenuOpen}
                className="md:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              aria-label="Mobil navigatsiya"
              className="md:hidden border-t border-slate-800 bg-[#0B1120] px-4 py-3 flex flex-col gap-2 text-sm text-slate-200"
            >
              <a href="#biography" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-cyan-400">
                Biografiya va Unvonlar
              </a>
              <a href="#explorer" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-cyan-400">
                3D Gidro-Vulqon Tahlili
              </a>
              <a href="#projects" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-cyan-400">
                50+ Loyiha va Ekspeditsiyalar
              </a>
              <a href="#publications" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-cyan-400">
                200+ Ilmiy Nashrlar
              </a>
              <a href="#ai-collaboration" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-cyan-400">
                AI Muloqot va Hamkorlik
              </a>
            </nav>
          )}
        </header>

        {/* HERO SECTION — Deep Abyssal Basalt + Interactive 3D Earth-Water-Volcano Canvas */}
        <section id="top" className="bg-[#090D16] text-white pt-10 pb-14 sm:pt-14 sm:pb-16 border-b border-slate-800">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left Editorial Typography */}
              <div className="lg:col-span-5 flex flex-col justify-between py-2">
                <div>
                  <p className="text-xs font-mono text-cyan-400 tracking-wide">
                    GIDROGEOLOGIYA · GEOTERMIYA · SUN’IY INTELLEKT
                  </p>
                  <h1 className="mt-4 font-serif text-4xl sm:text-5xl xl:text-[3.35rem] font-bold leading-[1.08] tracking-tight text-white">
                    Yer osti suvlari, geotermal energiya va raqamli yer ilmi
                  </h1>
                  <p className="mt-5 text-base sm:text-[17px] leading-relaxed text-slate-300 max-w-xl">
                    {professorProfile.degree}, {professorProfile.primaryRole}, Butun jahon ekologiya akademiyasi
                    akademigi va I.M. Gubkin mukofoti sovrindori {professorProfile.fullName}ning ilmiy portfeli.
                  </p>

                  {/* Honors summary line (unboxed metadata) */}
                  <div className="mt-5 text-xs sm:text-sm text-amber-400/95 font-medium leading-relaxed">
                    <span>HYDROENGEO DM sobiq direktori</span>
                    <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                    <span>Ekologiya akademigi</span>
                    <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                    <span>Gubkin mukofoti laureati</span>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#explorer"
                    className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
                  >
                    <span>3D Kesimni o‘rganish</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setCvModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
                  >
                    <span>Akademik CV</span>
                  </button>
                </div>
              </div>

              {/* Right Interactive 3D Hydro-Volcanic Canvas */}
              <div className="lg:col-span-7">
                <HydroVolcanicScene
                  mode={sceneMode}
                  onModeChange={setSceneMode}
                  heightClassName="h-[460px] sm:h-[520px] lg:h-[560px]"
                />
              </div>
            </div>

            {/* Full-Width 4-Column Milestone KPI Strip below Hero Split */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-800/90 pt-8">
              <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
                <div className="font-mono text-3xl font-bold text-cyan-400 tabular-nums">
                  <AnimatedCounter target={200} suffix="+" />
                </div>
                <p className="mt-1 text-sm font-semibold text-white">Ilmiy maqolalar</p>
                <p className="mt-1 text-xs text-slate-400">Monografiyalar, Elsevier/Springer maqolalari va atlaslar</p>
              </div>

              <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
                <div className="font-mono text-3xl font-bold text-amber-400 tabular-nums">
                  <AnimatedCounter target={50} suffix="+" />
                </div>
                <p className="mt-1 text-sm font-semibold text-white">Ilmiy va amaliy loyihalar</p>
                <p className="mt-1 text-xs text-slate-400">Markaziy Osiyo bo‘ylab gidrogeologik ekspeditsiyalar</p>
              </div>

              <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
                <div className="font-mono text-xl sm:text-2xl font-bold text-white">HYDROENGEO DM</div>
                <p className="mt-1 text-sm font-semibold text-cyan-300">Sobiq direktor (2008–2021)</p>
                <p className="mt-1 text-xs text-slate-400">Milliy yer osti suvlari monitoringi va kadastr rahbariyati</p>
              </div>

              <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
                <div className="font-serif text-xl sm:text-2xl font-bold text-amber-300">Gubkin mukofoti</div>
                <p className="mt-1 text-sm font-semibold text-white">Sovrindor & Ekologiya akademigi</p>
                <p className="mt-1 text-xs text-slate-400">Butun jahon ekologiya akademiyasining haqiqiy a’zosi</p>
              </div>
            </div>
          </div>
        </section>

        {/* MAIN ACADEMIC WORKSPACE: Sticky Left Profile Sidebar + Right Content Sections */}
        <main className="mx-auto max-w-[1400px] px-4 sm:px-8 py-12 lg:py-16">
          <div className="flex flex-col lg:flex-row gap-10 xl:gap-12">
            <SidebarDossier onOpenCv={() => setCvModalOpen(true)} onOpenAi={() => setAiDrawerOpen(true)} />

            <div className="flex-1 min-w-0 space-y-16">
              {/* SECTION 1: BIOGRAFIYA VA UNVONLAR */}
              <motion.section
                id="biography"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-24"
              >
                <div className="border-b border-slate-200 pb-4">
                  <p className="text-xs font-mono text-sky-700">01. AKADEMIK BIOGRAFIYA</p>
                  <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-slate-900">
                    Biografiya, Ilmiy Maktab va Unvonlar
                  </h2>
                </div>

                <p className="mt-6 text-lg font-medium leading-relaxed text-slate-800 max-w-3xl">
                  {professorProfile.biographyLead}
                </p>

                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm sm:text-[15px] leading-relaxed text-slate-700">
                  {professorProfile.biographyParagraphs.map((para, idx) => (
                    <p key={idx} className={idx === 2 ? 'md:col-span-2' : ''}>
                      {para}
                    </p>
                  ))}
                </div>

                {/* Documentary Field & Laboratory Visual Pair */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <figure className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
                    <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
                      {!brokenImages.hydroField ? (
                        <img
                          src={ASSET_IMAGES.hydroField}
                          alt="Markaziy Osiyo tog'oldi bulog'ida gidrogeologik monitoring stansiyasi"
                          referrerPolicy="no-referrer"
                          onError={() => markImageBroken('hydroField')}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-300 text-sm p-6 text-center">
                          Tog‘oldi gidrogeologik dala ekspeditsiyasi
                        </div>
                      )}
                    </div>
                    <figcaption className="p-4 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">Dala gidrometriyasi:</span> Yoriqli ohaktosh
                      qatlamidan chiquvchi mineral buloq va piezometrik kuzatuv posti.
                    </figcaption>
                  </figure>

                  <figure className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
                    <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
                      {!brokenImages.mineralLab ? (
                        <img
                          src={ASSET_IMAGES.mineralLab}
                          alt="Kern namunalari, mineral kristallar va gidrogeologik kontur xaritasi"
                          referrerPolicy="no-referrer"
                          onError={() => markImageBroken('mineralLab')}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-300 text-sm p-6 text-center">
                          Mineralogiya va kern tahlil laboratoriyasi
                        </div>
                      )}
                    </div>
                    <figcaption className="p-4 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">Laboratoriya tahlili:</span> Bazalt va cho‘kindi
                      jins kernlari, mineral kristallografiya hamda kontur xaritalash.
                    </figcaption>
                  </figure>
                </div>

                {/* Career & Honors Timeline */}
                <div className="mt-10 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
                  {professorProfile.timeline.map((item) => (
                    <div key={item.period} className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                      <div className="sm:col-span-3 font-mono text-xs font-semibold text-sky-700 tabular-nums pt-0.5">
                        {item.period}
                      </div>
                      <div className="sm:col-span-9">
                        <h3 className="text-base font-bold text-slate-900">
                          {item.role}
                          <span className="font-normal text-slate-500"> · {item.organization}</span>
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.section>

              {/* SECTION 2: 3D SUV, VULQON VA YER OSTI QATLAMLARI INTERAKTIV KO'RGAZMASI */}
              <motion.section
                id="explorer"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-24"
              >
                <div className="border-b border-slate-200 pb-4 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-amber-700">02. INTERAKTIV YER QATLAMLARI MODELI</p>
                    <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-slate-900">
                      Suv, Vulqon, Neft va Ekologiya Tahlili
                    </h2>
                  </div>

                  {/* Synchronized 3D Mode Switcher */}
                  <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
                    {(['hydro', 'geothermal', 'oil', 'ecology', 'ai-model'] as SceneModeId[]).map((mId) => (
                      <button
                        key={mId}
                        type="button"
                        onClick={() => setSceneMode(mId)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          sceneMode === mId
                            ? 'bg-[#090D16] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        {sceneModeSpecs[mId].shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 rounded-2xl bg-[#090D16] text-white border border-slate-800 p-6 sm:p-8">
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                    <div className="xl:col-span-7">
                      <p className="text-xs font-mono text-cyan-400">{activeSceneSpec.label}</p>
                      <h3 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-white">
                        {activeSceneSpec.subtitle}
                      </h3>
                      <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-300">
                        {activeSceneSpec.description}
                      </p>

                      {/* Calibrated Telemetry Metrics */}
                      <div className="mt-6 grid grid-cols-3 gap-3">
                        {activeSceneSpec.metrics.map((m) => (
                          <div key={m.label} className="rounded-xl bg-[#111827] border border-slate-800 p-3.5">
                            <p className="text-[11px] text-slate-400">{m.label}</p>
                            <p className="mt-1 font-mono text-base sm:text-lg font-bold text-amber-400 tabular-nums">
                              {m.value}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Geological Layer Specs */}
                      <div className="mt-6 divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#0F172A]">
                        {activeSceneSpec.layers.map((layer) => (
                          <div key={layer.name} className="p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                                <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
                                <span>{layer.name}</span>
                              </h4>
                              <div className="font-mono text-xs text-slate-300 tabular-nums">
                                <span>{layer.depth}</span>
                                <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                                <span className="text-cyan-400">{layer.conductivity}</span>
                                <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                                <span className="text-amber-400">{layer.temperature}</span>
                              </div>
                            </div>
                            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{layer.note}</p>
                          </div>
                        ))}
                      </div>

                      {sceneMode === 'hydro' && (
                        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {hydroStageSpecs.map((stage) => (
                            <div key={stage.id} className="rounded-xl bg-[#111827] border border-cyan-800/50 p-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-cyan-300">{stage.shortLabel}</span>
                                <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                                  {stage.telemetryValue}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{stage.summary}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {sceneMode === 'oil' && (
                        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {oilStageSpecs.map((stage) => (
                            <div key={stage.id} className="rounded-xl bg-[#111827] border border-amber-800/50 p-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-amber-300">{stage.shortLabel}</span>
                                <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                                  {stage.telemetryValue}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{stage.summary}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Geothermal Expedition Image & Direct 3D Jump */}
                    <div className="xl:col-span-5 space-y-4">
                      <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-900 aspect-[4/3]">
                        {!brokenImages.geothermalField ? (
                          <img
                            src={ASSET_IMAGES.geothermalField}
                            alt="Geotermal bug' chiqishi va termal zondlash ekspeditsiyasi"
                            referrerPolicy="no-referrer"
                            onError={() => markImageBroken('geothermalField')}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm p-6">
                            Geotermal va vulqonologik dala stansiyasi
                          </div>
                        )}
                      </div>
                      <div className="rounded-xl bg-[#111827] border border-slate-800 p-4 text-xs text-slate-300 leading-relaxed">
                        <p className="font-semibold text-white mb-1">3D Sahnani boshqarish ko‘rsatmasi</p>
                        <p>
                          Yuqoridagi interaktiv 3D kesimni sichqoncha bilan aylantiring, yaqinlashtiring va pastki
                          boshqaruv panelidagi <span className="text-cyan-400 font-medium">Qatlamlar</span> slayderi
                          orqali har bir geologik gorizontni alohida ajratib ko‘ring.
                        </p>
                        <a
                          href="#top"
                          className="mt-3 inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-medium"
                        >
                          <span>3D sahnaga qaytish</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.section>

              {/* SECTION 3: AI MAVZU MOSLASHTIRGICH & 50+ LOYIHALAR ARXIVI */}
              <motion.section
                id="projects"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-24 space-y-10"
              >
                {/* AI Research Match Widget */}
                <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                    <div>
                      <p className="text-xs font-mono text-cyan-700">AI MAVZU VA LOYIHA MOSLASHTIRGICH</p>
                      <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-slate-900">
                        Ilmiy Yo‘nalish bo‘yicha Moslashtirish (AI Match)
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600">
                        Qiziqtirgan tadqiqot yo‘nalishini tanlang — tizim mos loyihalar, nashrlar va istiqbolli ilmiy
                        burchaklarni darhol saralab beradi.
                      </p>
                    </div>
                  </div>

                  {/* Interactive Topic Selector */}
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                    {researchMatchTopics.map((topic) => {
                      const active = topic.id === activeMatchTopic.id;
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => setSelectedMatchTopicId(topic.id)}
                          className={`text-left rounded-xl border p-3.5 transition-colors ${
                            active
                              ? 'bg-[#090D16] border-[#090D16] text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <p className="text-sm font-semibold leading-snug">{topic.title}</p>
                          <p className={`mt-1 text-xs line-clamp-2 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                            {topic.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Matched Output */}
                  <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t border-slate-100">
                    <div className="lg:col-span-5 space-y-4">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{activeMatchTopic.title}</h3>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{activeMatchTopic.summary}</p>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        {activeMatchTopic.keyParameters.map((kp) => (
                          <div key={kp.label} className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                            <div className="text-[11px] text-slate-500">{kp.label}</div>
                            <div className="mt-0.5 font-mono text-xs font-bold text-slate-900 tabular-nums">
                              {kp.value}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-2">Tavsiya etilgan ilmiy yo‘nalishlar:</p>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {activeMatchTopic.suggestedAngles.map((angle) => (
                            <li key={angle} className="flex items-start gap-2">
                              <Compass className="w-3.5 h-3.5 text-sky-700 mt-0.5 shrink-0" />
                              <span>{angle}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-2.5">Mos loyihalar</p>
                        <div className="space-y-2.5">
                          {researchMatchResult.matchedProjects.map((proj) => (
                            <div key={proj.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                              <div className="text-[11px] font-mono text-sky-700">
                                {proj.code} · {proj.region}
                              </div>
                              <p className="mt-1 text-xs font-semibold text-slate-900 leading-snug">{proj.title}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-2.5">Mos ilmiy nashrlar</p>
                        <div className="space-y-2.5">
                          {researchMatchResult.matchedPublications.map((pub) => (
                            <button
                              key={pub.id}
                              type="button"
                              onClick={() => setSelectedPublication(pub)}
                              className="w-full text-left rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 hover:border-sky-400 transition-colors"
                            >
                              <div className="text-[11px] font-mono text-amber-700">
                                {pub.type} · {pub.year}
                              </div>
                              <p className="mt-1 text-xs font-semibold text-slate-900 leading-snug line-clamp-2">
                                {pub.title}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 50+ Projects & Expeditions Archive */}
                <div>
                  <div className="border-b border-slate-200 pb-4">
                    <p className="text-xs font-mono text-sky-700">03. LOYIHALAR VA EKSPEDITSIYALAR ARXIVI</p>
                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                      <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900">
                        50+ Geologik va Gidrogeologik Loyihalar
                      </h2>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        Gidrogeologiya: {projectCategoryCounts.Gidrogeologiya} · Geotermiya:{' '}
                        {projectCategoryCounts['Geotermiya va Vulqonologiya']} · Ekologiya:{' '}
                        {projectCategoryCounts.Ekologiya} · Sanoat:{' '}
                        {projectCategoryCounts['Sanoat va Kon loyihalari']}
                      </p>
                    </div>
                  </div>

                  {/* Filter Controls */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
                      {PROJECT_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setProjectCategory(cat)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            projectCategory === cat
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={projectSearch}
                        onChange={(e) => setProjectSearch(e.target.value)}
                        placeholder="Hudud yoki mavzu bo‘yicha..."
                        aria-label="Loyihalarni qidirish"
                        className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
                      />
                    </div>
                  </div>

                  {/* Project Cards */}
                  {filteredProjects.length === 0 ? (
                    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                      Tanlangan mezonlar bo‘yicha loyiha topilmadi. Qidiruv so‘zini yoki toifani o‘zgartiring.
                    </div>
                  ) : (
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                      {filteredProjects.map((proj) => (
                        <article
                          key={proj.id}
                          className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col justify-between hover:border-sky-300 transition-colors"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                              <span className="font-mono font-semibold text-sky-700">{proj.code}</span>
                              <span className="font-mono tabular-nums">
                                {proj.years} · {proj.depthMeters}
                              </span>
                            </div>

                            <h3 className="mt-2 font-serif text-xl font-bold text-slate-900 leading-snug">
                              {proj.title}
                            </h3>

                            <p className="mt-1.5 text-xs text-slate-500">
                              <span>{proj.category}</span>
                              <span className="mx-2" aria-hidden="true">·</span>
                              <span>{proj.region}</span>
                              <span className="mx-2" aria-hidden="true">·</span>
                              <span className="font-mono">{proj.coordinates}</span>
                            </p>

                            <p className="mt-3 text-sm text-slate-700 leading-relaxed">{proj.outcome}</p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-800">{proj.role}</span>
                            <span className="font-mono text-amber-700 tabular-nums">{proj.metrics.join(' · ')}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>

              {/* SECTION 4: 200+ ILMIY NASHRLAR BAZASI */}
              <motion.section
                id="publications"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-24"
              >
                <div className="border-b border-slate-200 pb-4">
                  <p className="text-xs font-mono text-sky-700">04. ILMIY NASHRLAR BAZASI</p>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                    <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900">
                      200+ Ilmiy Nashrlar Arxivi
                    </h2>
                    <p className="text-xs font-mono text-slate-500 tabular-nums">
                      Monografiya: {publicationTypeCounts.Monografiya} · Xalqaro jurnal:{' '}
                      {publicationTypeCounts['Xalqaro jurnal']} · Konferensiya: {publicationTypeCounts.Konferensiya} ·
                      Patent/Atlas: {publicationTypeCounts['Patent / Atlas']}
                    </p>
                  </div>
                </div>

                {/* Search + Type + Year Filters */}
                <div className="mt-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
                      {PUBLICATION_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setPubType(t)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            pubType === t
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1">
                      {YEAR_FILTERS.map((yf) => (
                        <button
                          key={yf}
                          type="button"
                          onClick={() => setPubYearFilter(yf)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap ${
                            pubYearFilter === yf
                              ? 'bg-white text-slate-900 shadow-sm font-semibold'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {yf}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={pubSearch}
                      onChange={(e) => setPubSearch(e.target.value)}
                      placeholder="Maqola nomi, jurnal (Elsevier, Springer), yil yoki kalit so‘z bo‘yicha qidirish..."
                      aria-label="Ilmiy nashrlarni qidirish"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                {/* Publications List */}
                {filteredPublications.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                    Ushbu qidiruv bo‘yicha ilmiy nashr topilmadi. Filtrlarni tozalab qayta urinib ko‘ring.
                  </div>
                ) : (
                  <div className="mt-6 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
                    {filteredPublications.map((pub) => (
                      <article key={pub.id} className="p-5 sm:p-6 hover:bg-slate-50/70 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="font-mono tabular-nums">
                            <span className="font-semibold text-sky-700">{pub.type}</span>
                            <span className="mx-2" aria-hidden="true">·</span>
                            <span>{pub.year}</span>
                            <span className="mx-2" aria-hidden="true">·</span>
                            <span>DOI: {pub.doi}</span>
                          </div>
                          <span className="font-mono text-amber-700 tabular-nums">
                            Iqtiboslar: {pub.citationCount}
                          </span>
                        </div>

                        <h3 className="mt-2 font-serif text-xl font-bold text-slate-900 leading-snug">
                          {pub.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {pub.authors} — <span className="italic">{pub.journalOrPublisher}</span>
                        </p>

                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedPublication(pub)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#090D16] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Annotatsiya va BibTeX</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickBibCopy(pub)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                          >
                            {copiedPubId === pub.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Nusxalandi</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>BibTeX nusxalash</span>
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </motion.section>

              {/* SECTION 5: AI ILMIY MULOQOT VA HAMKORLIK */}
              <motion.section
                id="ai-collaboration"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-24"
              >
                <div className="border-b border-slate-200 pb-4">
                  <p className="text-xs font-mono text-sky-700">05. AI MULOQOT VA ILMIY HAMKORLIK</p>
                  <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-slate-900">
                    Hydro-Geo AI Yordamchi va Hamkorlik Murojaati
                  </h2>
                </div>

                <div className="mt-6 grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                  <div className="xl:col-span-7">
                    <AiAssistantPanel initialTopic={activeMatchTopic.title} />
                  </div>

                  {/* Direct Collaboration Form */}
                  <div className="xl:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
                    <h3 className="font-serif text-2xl font-bold text-slate-900">
                      Ilmiy hamkorlik va maslahat so‘rovi
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Dissertatsiya rahbarligi, xalqaro grantlar, geotermal loyihalar yoki gidrogeologik ekspertiza
                      masalalari bo‘yicha murojaat yuboring.
                    </p>

                    <form onSubmit={handleContactSubmit} className="mt-5 space-y-4" noValidate>
                      <div>
                        <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 mb-1">
                          Ism-sharifingiz
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={contactForm.name}
                          onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                          placeholder="Masalan: Dr. Sardorbek Rahimov"
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1">
                            Elektron pochta
                          </label>
                          <input
                            id="contact-email"
                            type="email"
                            required
                            value={contactForm.email}
                            onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                            placeholder="nom@institut.uz"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                          />
                        </div>
                        <div>
                          <label htmlFor="contact-org" className="block text-xs font-semibold text-slate-700 mb-1">
                            Tashkilot / OTM
                          </label>
                          <input
                            id="contact-org"
                            type="text"
                            value={contactForm.organization}
                            onChange={(e) => setContactForm((f) => ({ ...f, organization: e.target.value }))}
                            placeholder="OTM yoki ilmiy markaz"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-700 mb-1">
                          Murojaat yo‘nalishi
                        </label>
                        <select
                          id="contact-subject"
                          value={contactForm.subject}
                          onChange={(e) => setContactForm((f) => ({ ...f, subject: e.target.value }))}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                        >
                          <option value="Ilmiy hamkorlik va ekspertiza">Ilmiy hamkorlik va ekspertiza</option>
                          <option value="Doktorantura va ilmiy rahbarlik">Doktorantura va ilmiy rahbarlik</option>
                          <option value="Geotermal va kon gidrogeologiyasi">Geotermal va kon gidrogeologiyasi</option>
                          <option value="Konferensiya va ma’ruza taklifi">Konferensiya va ma’ruza taklifi</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 mb-1">
                          Murojaat mazmuni
                        </label>
                        <textarea
                          id="contact-message"
                          rows={4}
                          required
                          value={contactForm.message}
                          onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                          placeholder="Loyiha, tadqiqot hududi yoki hamkorlik taklifi haqida qisqacha yozing..."
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                        />
                      </div>

                      {contactError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                        >
                          {contactError}
                        </div>
                      )}

                      {contactSuccessRef && (
                        <div
                          role="status"
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
                        >
                          Murojaatingiz muvaffaqiyatli qabul qilindi. Ro‘yxat raqami:{' '}
                          <span className="font-mono font-semibold">{contactSuccessRef}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={contactSubmitting}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#090D16] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
                      >
                        <Send className="w-4 h-4 text-cyan-400" />
                        <span>{contactSubmitting ? 'Yuborilmoqda...' : 'Murojaatni yuborish'}</span>
                      </button>
                    </form>
                  </div>
                </div>
              </motion.section>
            </div>
          </div>
        </main>

        {/* Quiet Academic Footer */}
        <footer className="bg-[#090D16] border-t border-slate-800 text-slate-400 py-8 no-print">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs">
            <p>
              © {new Date().getFullYear()} {professorProfile.fullName} · {professorProfile.degree}
            </p>
            <div className="flex items-center gap-5">
              <a href="#biography" className="hover:text-white transition-colors">
                Biografiya
              </a>
              <a href="#projects" className="hover:text-white transition-colors">
                Loyihalar
              </a>
              <a href="#publications" className="hover:text-white transition-colors">
                Nashrlar
              </a>
              <button
                type="button"
                onClick={() => setCvModalOpen(true)}
                className="hover:text-white transition-colors"
              >
                Akademik CV
              </button>
            </div>
          </div>
        </footer>

        {/* Modals & Drawers */}
        <PublicationsModal publication={selectedPublication} onClose={() => setSelectedPublication(null)} />
        <CvModal isOpen={cvModalOpen} onClose={() => setCvModalOpen(false)} />
        <AiAssistantDrawer isOpen={aiDrawerOpen} onClose={() => setAiDrawerOpen(false)} />
      </div>
    </MotionConfig>
  );
}
