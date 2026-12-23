import {
  type GeologicalProject,
  type HydroStageId,
  type KnowledgeEntry,
  type OilStageId,
  type ProjectCategory,
  type PublicationType,
  type ResearchMatchTopic,
  type ScientificPublication,
  type WeatherModeId,
} from '../data/portfolioData';

export function filterProjects(
  projects: GeologicalProject[],
  category: ProjectCategory | 'Barchasi',
  query: string,
): GeologicalProject[] {
  const normalizedQuery = query.trim().toLowerCase();
  return projects.filter((project) => {
    const matchesCategory = category === 'Barchasi' || project.category === category;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;

    const searchable = [
      project.title,
      project.code,
      project.region,
      project.role,
      project.outcome,
      ...project.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(normalizedQuery);
  });
}

export type YearFilter = 'Barchasi' | '2020+' | '2015–2019';

export function filterPublications(
  publications: ScientificPublication[],
  type: PublicationType | 'Barchasi',
  yearFilter: YearFilter,
  query: string,
): ScientificPublication[] {
  const normalizedQuery = query.trim().toLowerCase();
  return publications.filter((pub) => {
    const matchesType = type === 'Barchasi' || pub.type === type;
    if (!matchesType) return false;

    const matchesYear =
      yearFilter === 'Barchasi' ||
      (yearFilter === '2020+' && pub.year >= 2020) ||
      (yearFilter === '2015–2019' && pub.year >= 2015 && pub.year <= 2019);
    if (!matchesYear) return false;

    if (!normalizedQuery) return true;

    const searchable = [
      pub.title,
      pub.authors,
      pub.journalOrPublisher,
      String(pub.year),
      pub.abstract,
      ...pub.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(normalizedQuery);
  });
}

export interface ResearchMatchResult {
  topic: ResearchMatchTopic;
  matchedProjects: GeologicalProject[];
  matchedPublications: ScientificPublication[];
}

export function matchResearchTopic(
  topic: ResearchMatchTopic,
  projects: GeologicalProject[],
  publications: ScientificPublication[],
): ResearchMatchResult {
  const scoreKeywords = (tokens: string[]) => {
    const haystack = tokens.join(' ').toLowerCase();
    return topic.keywords.reduce((acc, kw) => (haystack.includes(kw.toLowerCase()) ? acc + 1 : acc), 0);
  };

  const matchedProjects = [...projects]
    .map((proj) => {
      const catBoost = topic.recommendedCategories.includes(proj.category) ? 4 : 0;
      const kwScore = scoreKeywords([proj.title, proj.outcome, ...proj.keywords]);
      return { proj, score: catBoost + kwScore };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.proj);

  const matchedPublications = [...publications]
    .map((pub) => ({
      pub,
      score: scoreKeywords([pub.title, pub.abstract, ...pub.keywords]),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.pub);

  return {
    topic,
    matchedProjects,
    matchedPublications,
  };
}

export function generateBibTeX(pub: ScientificPublication): string {
  const entryType = pub.type === 'Monografiya' ? 'book' : pub.type === 'Konferensiya' ? 'inproceedings' : 'article';
  const venueField =
    pub.type === 'Monografiya' ? 'publisher' : pub.type === 'Konferensiya' ? 'booktitle' : 'journal';

  return [
    `@${entryType}{${pub.bibtexKey},`,
    `  author    = {${pub.authors}},`,
    `  title     = {${pub.title}},`,
    `  ${venueField} = {${pub.journalOrPublisher}},`,
    `  year      = {${pub.year}},`,
    `  doi       = {${pub.doi}}`,
    `}`,
  ].join('\n');
}

export function queryLocalKnowledgeBase(
  question: string,
  kb: KnowledgeEntry[],
): { answer: string; matchedTitle: string; relatedTopics: string[] } {
  const normalized = question.trim().toLowerCase();
  if (!normalized) {
    return {
      answer: 'Iltimos, professorning ilmiy faoliyati, loyihalari yoki gidrogeologiya bo‘yicha savol kiriting.',
      matchedTitle: 'Umumiy ma’lumot',
      relatedTopics: ['HYDROENGEO DM', 'Geotermiya', 'AI modellashtirish'],
    };
  }

  const words = normalized
    .replace(/['‘’`ʻ.,?!:;()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  let bestEntry = kb[0];
  let bestScore = -1;

  for (const entry of kb) {
    let score = 0;
    const titleLower = entry.title.toLowerCase();
    const answerLower = entry.answer.toLowerCase();

    for (const kw of entry.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        score += 5;
      }
    }

    for (const word of words) {
      if (titleLower.includes(word)) score += 3;
      if (answerLower.includes(word)) score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestScore <= 0) {
    return {
      answer:
        'Professor Rustamjon Alimov — geologiya va mineralogiya fanlari doktori, HYDROENGEO DM sobiq direktori, Butun jahon ekologiya akademiyasi akademigi va I.M. Gubkin mukofoti sovrindori. U 200+ ilmiy maqolalar va 50+ loyihalar muallifi bo‘lib, asosiy tadqiqotlari yer osti suvlari, geotermiya-vulqon jarayonlari va sun’iy intellekt modellashtirishiga bag‘ishlangan.',
      matchedTitle: 'Akademik profil xulosasi',
      relatedTopics: ['200+ Ilmiy nashrlar', '50+ Loyihalar', 'Gubkin mukofoti'],
    };
  }

  return {
    answer: bestEntry.answer,
    matchedTitle: bestEntry.title,
    relatedTopics: bestEntry.relatedTopics,
  };
}

export interface ContactFormInput {
  name: string;
  email: string;
  organization: string;
  subject: string;
  message: string;
}

export function validateContactForm(input: ContactFormInput): string | null {
  if (input.name.trim().length < 2) {
    return 'Iltimos, to‘liq ism-sharifingizni kiriting.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return 'Iltimos, to‘g‘ri elektron pochta manzilini kiriting.';
  }
  if (input.message.trim().length < 10) {
    return 'Murojaat matni kamida 10 ta belgidan iborat bo‘lishi kerak.';
  }
  return null;
}

export function computeTerrainHeight(px: number, pz: number): number {
  const distVolcano = Math.hypot(px + 1.75, pz + 0.45);
  const hill = Math.max(0, 1.05 - distVolcano * 0.36);
  const valley = Math.exp(-Math.pow(px - 0.55, 2) * 0.48) * -0.14;
  const noise = Math.sin(px * 1.6) * Math.cos(pz * 1.4) * 0.06;
  return Math.max(0, hill * 0.48 + valley + noise);
}

export function computeOilConsumptionLevel(elapsedSeconds: number, isOilMode: boolean): number {
  const cycleSpeed = isOilMode ? 1.15 : 0.65;
  const wave = Math.sin(elapsedSeconds * cycleSpeed) * 0.5 + 0.5;
  return 0.34 + wave * 0.52;
}

export function computeOilStageTankLevel(stage: OilStageId, elapsedSeconds: number): number {
  const wave = Math.sin(elapsedSeconds * 1.1) * 0.5 + 0.5;
  if (stage === 1) return 0.22;
  if (stage === 2) return 0.28 + wave * 0.16;
  if (stage === 3) return 0.45 + ((elapsedSeconds * 0.28) % 1) * 0.45;
  return 0.86 - ((elapsedSeconds * 0.26) % 1) * 0.52;
}

export function computeHydroTowerLevel(stage: HydroStageId, elapsedSeconds: number): number {
  if (stage === 1) return 0.12;
  if (stage === 2) return 0.16;
  if (stage === 3) return 0.35 + ((elapsedSeconds * 0.3) % 1) * 0.55;
  return 0.88 - ((elapsedSeconds * 0.24) % 1) * 0.46;
}

export type EruptionPhase = 'idle' | 'countdown' | 'erupting' | 'cooling';

export interface EruptionState {
  phase: EruptionPhase;
  countdownSeconds: number;
  pressure: number;
  eruptionIntensity: number;
  lavaFlowProgress: number;
  lavaFlowExtent: number;
  lavaHeat: number;
  fountainIntensity: number;
}

export function computeEruptionState(timeSinceTriggerSec: number | null): EruptionState {
  if (timeSinceTriggerSec === null || timeSinceTriggerSec < 0 || timeSinceTriggerSec >= 15.5) {
    return {
      phase: 'idle',
      countdownSeconds: 0,
      pressure: 0,
      eruptionIntensity: 0,
      lavaFlowProgress: 0,
      lavaFlowExtent: 0,
      lavaHeat: 0,
      fountainIntensity: 0,
    };
  }

  if (timeSinceTriggerSec < 3.0) {
    const p = Math.min(1, timeSinceTriggerSec / 3.0);
    return {
      phase: 'countdown',
      countdownSeconds: Math.max(1, Math.min(3, Math.ceil(3.0 - timeSinceTriggerSec))),
      pressure: p,
      eruptionIntensity: 0,
      lavaFlowProgress: 0,
      lavaFlowExtent: 0,
      lavaHeat: 0.25 + p * 0.45,
      fountainIntensity: 0,
    };
  }

  if (timeSinceTriggerSec < 9.5) {
    const dtErupt = timeSinceTriggerSec - 3.0;
    const extent = Math.min(1, dtErupt / 3.8);
    const erupt = Math.min(1, dtErupt / 0.4);
    const fountainPeak = erupt * (dtErupt < 4.8 ? 1.0 : Math.max(0.45, 1.0 - (dtErupt - 4.8) * 0.32));
    return {
      phase: 'erupting',
      countdownSeconds: 0,
      pressure: 1,
      eruptionIntensity: erupt,
      lavaFlowProgress: extent,
      lavaFlowExtent: extent,
      lavaHeat: 1.0,
      fountainIntensity: fountainPeak,
    };
  }

  const coolFactor = Math.max(0, 1 - (timeSinceTriggerSec - 9.5) / 6.0);
  return {
    phase: 'cooling',
    countdownSeconds: 0,
    pressure: coolFactor,
    eruptionIntensity: coolFactor,
    lavaFlowProgress: coolFactor,
    lavaFlowExtent: 1.0,
    lavaHeat: Math.max(0.08, coolFactor * 0.92),
    fountainIntensity: Math.max(0, coolFactor - 0.65) * 1.2,
  };
}

export interface WeatherPhysicsSpec {
  wetTarget: number;
  snowTarget: number;
  infiltrationMultiplier: number;
  fogHex: string;
}

export function getWeatherPhysicsSpec(weather: WeatherModeId): WeatherPhysicsSpec {
  if (weather === 'rain') {
    return {
      wetTarget: 1.0,
      snowTarget: 0,
      infiltrationMultiplier: 1.85,
      fogHex: '#0c1320',
    };
  }
  if (weather === 'snow') {
    return {
      wetTarget: 0.15,
      snowTarget: 1.0,
      infiltrationMultiplier: 0.72,
      fogHex: '#101929',
    };
  }
  return {
    wetTarget: 0,
    snowTarget: 0,
    infiltrationMultiplier: 1.0,
    fogHex: '#090D16',
  };
}


