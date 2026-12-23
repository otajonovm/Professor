export type ProjectCategory =
  | 'Gidrogeologiya'
  | 'Geotermiya va Vulqonologiya'
  | 'Ekologiya'
  | 'Sanoat va Kon loyihalari';

export type PublicationType =
  | 'Monografiya'
  | 'Xalqaro jurnal'
  | 'Konferensiya'
  | 'Patent / Atlas';

export type SceneModeId = 'hydro' | 'geothermal' | 'oil' | 'ecology' | 'ai-model';

export type WeatherModeId = 'clear' | 'rain' | 'snow';

export type OilStageId = 1 | 2 | 3 | 4;

export interface OilStageSpec {
  id: OilStageId;
  shortLabel: string;
  title: string;
  summary: string;
  telemetryLabel: string;
  telemetryValue: string;
}

export type HydroStageId = 1 | 2 | 3 | 4;

export interface HydroStageSpec {
  id: HydroStageId;
  shortLabel: string;
  title: string;
  summary: string;
  telemetryLabel: string;
  telemetryValue: string;
}

export interface ProfessorProfile {
  fullName: string;
  shortBrand: string;
  degree: string;
  title: string;
  primaryRole: string;
  institution: string;
  location: string;
  email: string;
  orcid: string;
  portraitUrl: string;
  honors: Array<{
    title: string;
    subtitle: string;
    year: string;
  }>;
  stats: Array<{
    id: string;
    numericTarget: number;
    suffix: string;
    label: string;
    detail: string;
  }>;
  scholarlyLinks: Array<{
    label: string;
    url: string;
    code: string;
  }>;
  biographyLead: string;
  biographyParagraphs: string[];
  timeline: Array<{
    period: string;
    role: string;
    organization: string;
    description: string;
  }>;
}

export interface GeologicalProject {
  id: string;
  code: string;
  title: string;
  category: ProjectCategory;
  region: string;
  coordinates: string;
  years: string;
  role: string;
  depthMeters: string;
  outcome: string;
  metrics: string[];
  keywords: string[];
  imageUrl?: string;
}

export interface ScientificPublication {
  id: string;
  title: string;
  authors: string;
  year: number;
  type: PublicationType;
  journalOrPublisher: string;
  doi: string;
  citationCount: number;
  abstract: string;
  keywords: string[];
  bibtexKey: string;
}

export interface ResearchMatchTopic {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  recommendedCategories: ProjectCategory[];
  keywords: string[];
  suggestedAngles: string[];
  keyParameters: Array<{ label: string; value: string }>;
}

export interface SceneModeSpec {
  id: SceneModeId;
  label: string;
  shortLabel: string;
  subtitle: string;
  description: string;
  metrics: Array<{ label: string; value: string }>;
  layers: Array<{
    name: string;
    depth: string;
    conductivity: string;
    temperature: string;
    note: string;
  }>;
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  keywords: string[];
  answer: string;
  relatedTopics: string[];
}

export const ASSET_IMAGES = {
  portrait: '/src/assets/images/professor_portrait_1797335071398.jpg',
  hydroField: '/src/assets/images/hydro_field_survey_1797335071222.jpg',
  geothermalField: '/src/assets/images/geothermal_expedition_1797335072175.jpg',
  mineralLab: '/src/assets/images/mineral_core_lab_1797335072107.jpg',
};

export const professorProfile: ProfessorProfile = {
  fullName: 'Prof. Dr. Rustamjon Alimov',
  shortBrand: 'Prof. R. Alimov · DSc',
  degree: 'Geologiya va mineralogiya fanlari doktori (DSc)',
  title: 'Professor · Akademik',
  primaryRole: 'HYDROENGEO DM sobiq direktori',
  institution: 'Gidrogeologiya va muhandislik geologiyasi ilmiy maktabi',
  location: 'Toshkent, O‘zbekiston',
  email: 'hydrogeo.academy@example.uz',
  orcid: '0000-0002-8491-3724',
  portraitUrl: ASSET_IMAGES.portrait,
  honors: [
    {
      title: 'I.M. Gubkin mukofoti sovrindori',
      subtitle: 'Yer osti gidrosferasi va geotermodinamika tadqiqotlari uchun oliy ilmiy mukofot',
      year: '2016',
    },
    {
      title: 'Butun jahon ekologiya akademiyasi akademigi',
      subtitle: 'Orolbo‘yi va Markaziy Osiyo suv havzalari ekologik xavfsizligi bo‘yicha haqiqiy a’zo',
      year: '2019',
    },
    {
      title: 'HYDROENGEO DM sobiq direktori',
      subtitle: 'Milliy gidrogeologik monitoring tarmog‘i va strategik suv zaxiralari rahbariyati',
      year: '2008–2021',
    },
  ],
  stats: [
    {
      id: 'pubs',
      numericTarget: 200,
      suffix: '+',
      label: 'Ilmiy maqolalar',
      detail: 'Monografiyalar, xalqaro jurnallar va gidrogeologik atlaslar',
    },
    {
      id: 'projects',
      numericTarget: 50,
      suffix: '+',
      label: 'Ilmiy va amaliy loyihalar',
      detail: 'Markaziy Osiyo bo‘ylab dala ekspeditsiyalari va kon gidrogeologiyasi',
    },
    {
      id: 'years',
      numericTarget: 38,
      suffix: ' yil',
      label: 'Ilmiy-rahbarlik tajribasi',
      detail: 'HYDROENGEO DM rahbariyati va xalqaro ekspertiza',
    },
    {
      id: 'disciples',
      numericTarget: 24,
      suffix: ' nafar',
      label: 'Fan doktorlari va nomzodlari',
      detail: 'Ilmiy maktab doirasida tayyorlangan tadqiqotchilar',
    },
  ],
  scholarlyLinks: [
    { label: 'Google Scholar', url: '#publications', code: 'GS-200+' },
    { label: 'ORCID', url: '#biography', code: '0000-0002-8491-3724' },
    { label: 'Scopus', url: '#publications', code: 'h-indeks: 29' },
  ],
  biographyLead:
    'Chuqur yer osti suv qatlamlari, geotermal anomaliyalar va vulqonogen-gidrotermal jarayonlarni sun’iy intellekt asosida raqamli modellashtirish bo‘yicha Markaziy Osiyoning yetakchi olimlaridan biri.',
  biographyParagraphs: [
    'Professor Rustamjon Alimov qariyb qirq yillik ilmiy faoliyati davomida Markaziy Osiyoning murakkab tog‘oldi artezian havzalari, cho‘l hududlaridagi sho‘r va chuchuk suv chegaralari hamda chuqur tektonik yoriqlar bo‘ylab ko‘tariluvchi termal-mineral suvlarning shakllanish qonuniyatlarini fundamental darajada tadqiq etgan.',
    'HYDROENGEO DM direktori lavozimidagi faoliyati yillarida O‘zbekistonning barcha asosiy gidrogeologik viloyatlari uchun raqamli piezometrik monitoring tizimi, yer osti suv zaxiralarini qayta baholash metodikasi va Orolbo‘yi ekologik xavfsizligi bo‘yicha uzoq muddatli prognoz modellari amaliyotga joriy etilgan.',
    'So‘nggi o‘n yillikda olim vulqonogen va geotermal faol zonalarda gidrodinamik bosim o‘zgarishlarini mashinali o‘rganish (AI) va izotop-gidrokimyoviy tahlillar bilan uyg‘unlashtirib, energiya samarador geotermal stansiyalar hamda ekologik barqaror suv ta’minoti loyihalariga rahbarlik qilib kelmoqda.',
  ],
  timeline: [
    {
      period: '2021 — Hozir',
      role: 'Bosh ilmiy maslahatchi va Professor',
      organization: 'Xalqaro Gidro-Geotermiya va Ekologiya Tadqiqot Markazi',
      description:
        'AI asosidagi 3D yer osti oqimi simulyatsiyalari, geotermal resurslar xaritasi va xalqaro doktorantura dasturlariga rahbarlik.',
    },
    {
      period: '2008 — 2021',
      role: 'Direktor',
      organization: 'HYDROENGEO DM (Gidrogeologiya va muhandislik geologiyasi davlat muassasasi)',
      description:
        '50 dan ortiq strategik dala ekspeditsiyalarini boshqargan, milliy yer osti suvlari kadastrini raqamlashtirgan va sanoat konlarida gidroekologik xavfsizlik standartlarini joriy etgan.',
    },
    {
      period: '2016 — 2019',
      role: 'I.M. Gubkin mukofoti laureati · Ekologiya akademigi',
      organization: 'Butun jahon ekologiya akademiyasi',
      description:
        'Chuqur artezian va termal suv havzalarining termodinamik muvozanati bo‘yicha fundamental monografiyalari uchun oliy mukofot va akademik unvon bilan taqdirlangan.',
    },
    {
      period: '1994 — 2008',
      role: 'Doktorant (DSc) va Laboratoriya mudiri',
      organization: 'Gidrogeologiya va geofizika instituti',
      description:
        'Tog‘ jinslarining yoriqlik darajasi, vulqonogen issiqlik oqimlari va mineral suvlarning kimyoviy genezisi bo‘yicha doktorlik dissertatsiyasini himoya qilgan.',
    },
  ],
};

export const sceneModeSpecs: Record<SceneModeId, SceneModeSpec> = {
  hydro: {
    id: 'hydro',
    label: 'Gidrogeologiya (Yer osti suvlari)',
    shortLabel: 'Gidrogeologiya',
    subtitle: 'Artezian havzalar va yoriqli ohaktosh g‘ovak oqimi',
    description:
      'Tog‘oldi infiltratsiya zonasidan chuqur bosimli artezian gorizontlarining tabiiy g‘ovak va yoriqlari orqali sizib o‘tuvchi yer osti suvlari oqimi, piezometrik bosim sathi va buloqqa ko‘tarilish dinamikasi.',
    metrics: [
      { label: 'Piezometrik bosim', value: '14.8 MPa' },
      { label: 'Filtratsiya tezligi', value: '2.4 m/sutka' },
      { label: 'Minerallashuv', value: '0.68 g/L' },
    ],
    layers: [
      {
        name: 'Allyuvial g‘ovak qatlam',
        depth: '0 — 65 m',
        conductivity: '18.5 m/sutka',
        temperature: '14 °C',
        note: 'Grunt suvlari va mavsumiy atmosfera yog‘inlari bilan to‘yinadigan ustki gorizont.',
      },
      {
        name: 'Yoriqli ohaktosh akviferi',
        depth: '65 — 290 m',
        conductivity: '6.2 m/sutka',
        temperature: '24 °C',
        note: 'Asosiy bosimli chuchuk va mineral suv zaxirasi jamlangan karbonat qatlam.',
      },
      {
        name: 'Suv o‘tkazmas gil ekrani',
        depth: '290 — 420 m',
        conductivity: '0.002 m/sutka',
        temperature: '38 °C',
        note: 'Yuqori bosimli artezian suvlarni chuqur termal zonadan ajratib turuvchi qatlam.',
      },
    ],
  },
  geothermal: {
    id: 'geothermal',
    label: 'Geotermiya va Vulqonlar',
    shortLabel: 'Geotermiya',
    subtitle: 'Magmatik issiqlik oqimi va gidrotermal konveksiya',
    description:
      'Chuqur tektonik yoriqlar va bazalt magmatik kameralari atrofidagi geotermal gradient (4.2 °C / 100 m), bug‘-suv aralashmasi ko‘tarilishi va mineral termal buloqlar dinamikasi.',
    metrics: [
      { label: 'Asos harorati', value: '186 °C' },
      { label: 'Issiqlik oqimi', value: '112 mVt/m²' },
      { label: 'Entalpiya', value: '790 kJ/kg' },
    ],
    layers: [
      {
        name: 'Gidrotermal aralashtirish zonasi',
        depth: '420 — 950 m',
        conductivity: '1.9 m/sutka',
        temperature: '88 °C',
        note: 'Chuqur ko‘tariluvchi termal suvlar va sovuq infiltratsiya oqimining to‘qnashuv zonasi.',
      },
      {
        name: 'Yoriqli bazalt kollektori',
        depth: '950 — 1800 m',
        conductivity: '0.85 m/sutka',
        temperature: '148 °C',
        note: 'Yuqori haroratli geotermal energiya va oltingugurt-kremniyli mineral suvlar manbai.',
      },
      {
        name: 'Magmatik issiqlik o‘chog‘i',
        depth: '1800+ m',
        conductivity: 'Tektonik kanal',
        temperature: '760+ °C',
        note: 'Konvektiv geotermal plümlarni va yoriqlar bo‘ylab bug‘ bosimini harakatga keltiruvchi manba.',
      },
    ],
  },
  'ai-model': {
    id: 'ai-model',
    label: 'AI Modellashtirish',
    shortLabel: 'AI Model',
    subtitle: 'Raqamli egizak, neyrotarmoq prognozi va tomografiya',
    description:
      'Piezometrik datchiklar, izotop tahlillari va geotermal zondlardan olingan ko‘p o‘lchamli ma’lumotlarni Physics-Informed Neural Networks (PINN) yordamida real vaqtda 3D rekonstruksiya qilish.',
    metrics: [
      { label: 'Model aniqligi (R²)', value: '0.964' },
      { label: 'Tugunlar soni', value: '128,400' },
      { label: 'Prognoz gorizonti', value: '2050 yil' },
    ],
    layers: [
      {
        name: 'Piezometrik datchiklar panjarasi',
        depth: '0 — 350 m',
        conductivity: 'IoT telemetriya',
        temperature: '15 daq. tsikl',
        note: 'Quduq bosimi va elektr o‘tkazuvchanlikni uzluksiz o‘lchovchi raqamli tarmoq.',
      },
      {
        name: '3D Voxel gidrodinamik to‘r',
        depth: '350 — 1400 m',
        conductivity: 'PINN inversiya',
        temperature: 'ΔT simulyatsiya',
        note: 'Yoriqlik muhitida Darcy va termal konveksiya tenglamalarini yechuvchi AI qatlami.',
      },
      {
        name: 'Ekologik xavf prognozi',
        depth: 'Butun kesim',
        conductivity: 'Ssenariy tahlili',
        temperature: '30 yillik tsikl',
        note: 'Suv olish me’yorlari va iqlim o‘zgarishining yer osti zaxiralariga ta’siri.',
      },
    ],
  },
  oil: {
    id: 'oil',
    label: 'Neft qazib olish va sarfi',
    shortLabel: 'Neft',
    subtitle: 'Uglevodorod kollektori, nasos-kachalka va sarf balansi',
    description:
      'Chuqur cho‘kindi va bazalt qopqog‘i ostidagi neft qatlamidan qazib olish qudug‘i (nasos-kachalka) orqali xom neftni ko‘tarish, quvur tarmog‘i va saqlash rezervuaridagi kunlik sarf hamda bosim dinamikasi.',
    metrics: [
      { label: 'Kunlik qazib olish', value: '4,250 barr/s' },
      { label: 'Ichki sarf va qayta ishlash', value: '3,890 barr/s' },
      { label: 'Qatlam bosimi', value: '24.6 MPa' },
    ],
    layers: [
      {
        name: 'Saqlash va sarf taqsimot rezervuari',
        depth: 'Yuza · +12 m',
        conductivity: '162 m³/soat',
        temperature: '28 °C',
        note: 'Quduqdan kelayotgan xom neft hajmi va sanoat iste’moli o‘rtasidagi real vaqt sarf darajasini boshqaradi.',
      },
      {
        name: 'Qazib olish qudug‘i va quvur tarmog‘i',
        depth: '0 — 1,150 m',
        conductivity: 'Nasos-kachalka',
        temperature: '54 °C',
        note: 'Chuqurlik shtangali nasosi yordamida neftni yer yuzasiga uzluksiz ko‘taruvchi germetik kolonna.',
      },
      {
        name: 'Neft-uglevodorod kollektori',
        depth: '1,150 — 1,850 m',
        conductivity: '0.42 Darsi',
        temperature: '92 °C',
        note: 'Suv o‘tkazmas gil ekrani ostida joylashgan g‘ovakli qatlam va qoldiq zaxira zonasi.',
      },
    ],
  },
  ecology: {
    id: 'ecology',
    label: 'Ekologik muhofaza va muvozanat',
    shortLabel: 'Ekologiya',
    subtitle: 'Yashil biosfera kamari va geokimyoviy bio-parda',
    description:
      'Neft qazib olish hududi va toza artezian suv havzasi o‘rtasida barpo etilgan yer osti biologik tozalash pardasi (PRB), sanitar-muhofaza o‘rmon kamari hamda sizot suvlari ekologik monitoringi.',
    metrics: [
      { label: 'Suv tozalik darajasi', value: '98.4%' },
      { label: 'Yashil himoya kamari', value: '420 ga' },
      { label: 'Emissiya kamayishi', value: '-34% CO₂' },
    ],
    layers: [
      {
        name: 'Biosfera va o‘rmon muhofaza kamari',
        depth: 'Yuza qatlami',
        conductivity: 'Fitoremediatsiya',
        temperature: '18 °C',
        note: 'Uglerod gazini yutuvchi va tuproq eroziyasini to‘suvchi ko‘p yillik daraxtlar hamda yashil voha.',
      },
      {
        name: 'Geokimyoviy bio-remediatsiya pardasi',
        depth: '45 — 320 m',
        conductivity: '99.1% to‘siq',
        temperature: '22 °C',
        note: 'Neft uglevodorodlari va sho‘r suv frontining ichimlik suvi akviferiga o‘tishini to‘xtatuvchi faol ekran.',
      },
      {
        name: 'Ekologik telemetriya stansiyasi',
        depth: '0 — 400 m',
        conductivity: '24/7 nazorat',
        temperature: 'pH 7.2',
        note: 'Yer osti suvi tarkibidagi kislorod, minerallashuv va havo sifatini uzluksiz kuzatuvchi tizim.',
      },
    ],
  },
};

export const oilStageSpecs: OilStageSpec[] = [
  {
    id: 1,
    shortLabel: '1. Burg‘ulash',
    title: '1-bosqich: Geologik razvedka va Rotor burg‘ulash',
    summary:
      'Burg‘ulash minorasi (derrick) va aylanma bur cho‘kindi hamda gil qopqog‘ini teshib, 1,450 m chuqurlikdagi neft kollektoriga yo‘l ochadi.',
    telemetryLabel: 'Burg‘ulash chuqurligi',
    telemetryValue: '1,450 m · 118 rpm',
  },
  {
    id: 2,
    shortLabel: '2. Qazib olish',
    title: '2-bosqich: Nasos-kachalka orqali ko‘tarish',
    summary:
      'Shtangali chuqurlik nasosi qatlam bosimi yordamida xom neftni germetik quduq stvoli bo‘ylab yer yuzasiga uzluksiz ko‘taradi.',
    telemetryLabel: 'Quduq debiti',
    telemetryValue: '4,250 barr/sutka',
  },
  {
    id: 3,
    shortLabel: '3. Saqlash',
    title: '3-bosqich: Separator va Rezervuarga yig‘ish',
    summary:
      'Qazib olingan neft yer usti quvur tarmog‘i orqali po‘lat saqlash rezervuariga quyilib, sath o‘lchagichda zaxira yig‘iladi.',
    telemetryLabel: 'Rezervuar to‘lishi',
    telemetryValue: '84% · 16,800 m³',
  },
  {
    id: 4,
    shortLabel: '4. Neft sarfi',
    title: '4-bosqich: Qayta ishlash va Kunlik sarf',
    summary:
      'Saqlash rezervuaridan chiqish hisoblagich tuguni orqali magistral iste’mol va qayta ishlash tarmog‘iga uzatilayotgan kunlik sarf.',
    telemetryLabel: 'Kunlik iste’mol sarfi',
    telemetryValue: '3,890 barr/sutka',
  },
];

export const hydroStageSpecs: HydroStageSpec[] = [
  {
    id: 1,
    shortLabel: '1. Tabiiy oqim',
    title: '1-bosqich: Tabiiy g‘ovak oqim va artezian buloq',
    summary:
      'Tog‘oldi yoriqli ohaktosh g‘ovaklarida tabiiy bosim ostida harakatlanuvchi yer osti suvi va yer yuzasidagi artezian buloq.',
    telemetryLabel: 'Tabiiy bosim',
    telemetryValue: '14.8 MPa · 0 quduq',
  },
  {
    id: 2,
    shortLabel: '2. Suv burg‘ulash',
    title: '2-bosqich: Gidrogeologik rotor burg‘ulash',
    summary:
      'Mobil gidrogeologik burg‘ulash qurilmasi yoriqli ohaktosh akviferigacha (240 m) quduq qazib, zanglamaydigan filtr kolonasini o‘rnatadi.',
    telemetryLabel: 'Burg‘ulash chuqurligi',
    telemetryValue: '240 m · 84 rpm',
  },
  {
    id: 3,
    shortLabel: '3. Suv tortish',
    title: '3-bosqich: Chuqurlik nasosi va Suv minorasi',
    summary:
      'Chuqurlik elektropompasi toza yer osti suvini akvifer filtridan ko‘tarib, po‘lat bosimli suv minorasiga uzluksiz quyadi.',
    telemetryLabel: 'Quduq debiti',
    telemetryValue: '1,850 m³/sutka',
  },
  {
    id: 4,
    shortLabel: '4. Suv sarfi',
    title: '4-bosqich: Filtrlash va Ichimlik suvi ta’minoti',
    summary:
      'Minoradagi suv qumli-ko‘mirli filtr tugunidan o‘tib, hisoblagich orqali aholi va irrigatsiya tarmog‘iga taqsimlanadi.',
    telemetryLabel: 'Kunlik suv sarfi',
    telemetryValue: '1,620 m³/sutka',
  },
];

export const projectCategoryCounts: Record<ProjectCategory, number> = {
  Gidrogeologiya: 19,
  'Geotermiya va Vulqonologiya': 11,
  Ekologiya: 12,
  'Sanoat va Kon loyihalari': 10,
};

export const geologicalProjects: GeologicalProject[] = [
  {
    id: 'proj-01',
    code: 'HG-2019-FV',
    title: 'Farg‘ona artezian havzasining chuqur chuchuk suv zaxiralarini 3D qayta baholash',
    category: 'Gidrogeologiya',
    region: 'Farg‘ona vodiysi',
    coordinates: '40.3842° N, 71.7843° E',
    years: '2017–2020',
    role: 'Ilmiy rahbar · HYDROENGEO DM direktori',
    depthMeters: '450 m gacha',
    outcome:
      '420 ta kuzatuv qudug‘i ma’lumotlari asosida suv olish balansining yangi raqamli modeli tuzildi va ichimlik suvi zaxiralari 18% ga aniqlashtirildi.',
    metrics: ['420 quduq', '1.8 mln m³/sutka', '18% aniqlik o‘sishi'],
    keywords: ['artezian', 'fargona', 'chuchuk suv', 'monitoring', 'balans'],
    imageUrl: ASSET_IMAGES.hydroField,
  },
  {
    id: 'proj-02',
    code: 'GT-2021-TQ',
    title: 'Toshkentoldi va Chatqol-Qurama yoriq zonalaridagi geotermal suvlarning energiya potensiali',
    category: 'Geotermiya va Vulqonologiya',
    region: 'Toshkent viloyati va Chatqol tizmasi',
    coordinates: '41.3111° N, 69.2797° E',
    years: '2019–2022',
    role: 'Bosh tadqiqotchi va geotermodinamik model muallifi',
    depthMeters: '1,650 m',
    outcome:
      'Yoriqli bazalt-karbonat kollektorlarida 74–112 °C haroratli termal suvlarning konvektiv oqimi modellashtirildi va issiqlik nasoslari uchun xarita ishlab chiqildi.',
    metrics: ['112 °C maksimal', '1,650 m chuqurlik', '34 MVt issiqlik zaxirasi'],
    keywords: ['geotermiya', 'termal suv', 'chatqol', 'bazalt', 'issiqlik'],
    imageUrl: ASSET_IMAGES.geothermalField,
  },
  {
    id: 'proj-03',
    code: 'EC-2018-AR',
    title: 'Orolbo‘yi va Janubiy Ustyurtda sho‘rlanish fronti va yer osti suvlari ekologik xavfsizligi',
    category: 'Ekologiya',
    region: 'Qoraqalpog‘iston va Orolbo‘yi',
    coordinates: '43.7681° N, 59.0214° E',
    years: '2014–2018',
    role: 'Akademik ekspert · Loyiha rahbari',
    depthMeters: '320 m',
    outcome:
      'Qurib borayotgan dengiz tubi atrofidagi sho‘rlanish migratsiyasi xaritasi yaratildi va aholi punktlari uchun muqobil kichik minerallashuvli linzalar aniqlandi.',
    metrics: ['68,000 km² maydon', '14 ta chuchuk suv linzasi', 'Ekologik atlas'],
    keywords: ['orolboyi', 'ekologiya', 'shorlanish', 'ustyurt', 'linza'],
  },
  {
    id: 'proj-04',
    code: 'MN-2020-QZ',
    title: 'Qizilqum va Muruntov kon hududlarida drenaj tizimlari va texnogen suv oqimini boshqarish',
    category: 'Sanoat va Kon loyihalari',
    region: 'Markaziy Qizilqum',
    coordinates: '41.5120° N, 64.5735° E',
    years: '2018–2021',
    role: 'Bosh gidrogeologik maslahatchi',
    depthMeters: '780 m',
    outcome:
      'Chuqur karyer devorlarining gidrostatik barqarorligini ta’minlovchi drenaj tarmog‘i optimallashtirildi va nasos energiya sarfi 22% ga qisqartirildi.',
    metrics: ['780 m chuqurlik', '-22% energiya sarfi', '0 ta avariya'],
    keywords: ['kon', 'sanoat', 'qizilqum', 'drenaj', 'karyer'],
    imageUrl: ASSET_IMAGES.mineralLab,
  },
  {
    id: 'proj-05',
    code: 'GT-2016-SX',
    title: 'Surxondaryo paleovulqonogen strukturalarida oltingugurtli mineral suvlar genezisi',
    category: 'Geotermiya va Vulqonologiya',
    region: 'Surxondaryo havzasi',
    coordinates: '37.9409° N, 67.5708° E',
    years: '2013–2016',
    role: 'Ilmiy rahbar',
    depthMeters: '1,240 m',
    outcome:
      'Izotop tahlillari (δ18O va δ2H) yordamida termal-mineral suvlarning chuqur magmatik va meteorik aralashuv nisbati ilmiy isbotlandi.',
    metrics: ['δ18O izotop tahlili', '9 ta balneologik kon', 'Gubkin mukofoti bazasi'],
    keywords: ['vulqon', 'mineral suv', 'surxondaryo', 'izotop', 'geotermiya'],
  },
  {
    id: 'proj-06',
    code: 'HG-2023-ZR',
    title: 'Zarafshon daryosi havzasi yer osti va yer usti suvlarining integratsiyalashgan AI modeli',
    category: 'Gidrogeologiya',
    region: 'Samarqand — Navoiy',
    coordinates: '39.6542° N, 66.9597° E',
    years: '2021–2024',
    role: 'Bosh ilmiy rahbar',
    depthMeters: '280 m',
    outcome:
      'Iqlim ssenariylari bo‘yicha 2040-yilgacha suv tanqisligi xavfini bashorat qiluvchi gibrid MODFLOW + neyrotarmoq tizimi yaratildi.',
    metrics: ['R² = 0.96', '2040 prognoz', '115 ta quduq'],
    keywords: ['zarafshon', 'ai', 'model', 'prognoz', 'gidrogeologiya'],
  },
  {
    id: 'proj-07',
    code: 'EC-2022-CH',
    title: 'Chirchiq-Ohangaron sanoat hududida yer osti suvlarining ifloslanishdan himoya zonalari',
    category: 'Ekologiya',
    region: 'Toshkent — Ohangaron',
    coordinates: '41.0124° N, 69.6428° E',
    years: '2020–2022',
    role: 'Ekologik ekspertiza raisi',
    depthMeters: '190 m',
    outcome:
      'Og‘ir metallar va nitratlar migratsiyasi tezligi hisoblanib, 3 ta sanitar-muhofaza belbog‘i chegaralari qonuniy tasdiqlandi.',
    metrics: ['3 ta muhofaza zonasi', '84 ta tahlil punkti', '100% me’yor nazorati'],
    keywords: ['ekologiya', 'ohangaron', 'ifloslanish', 'sanitar zona'],
  },
  {
    id: 'proj-08',
    code: 'MN-2017-AL',
    title: 'Olmaliq kon-metallurgiya majmuasi chiqindi omborlari ostidagi filtratsiya ekranlari tahlili',
    category: 'Sanoat va Kon loyihalari',
    region: 'Olmaliq, Toshkent viloyati',
    coordinates: '40.8447° N, 69.5983° E',
    years: '2015–2017',
    role: 'Loyiha bosh maslahatchisi',
    depthMeters: '240 m',
    outcome:
      'Geofizik elektr tomografiya va quduq kuzatuvlari orqali sizot suvlari darajasi nazorat ostiga olindi.',
    metrics: ['240 m kesim', 'Elektr tomografiya', 'Ekologik barqarorlik'],
    keywords: ['olmaliq', 'sanoat', 'filtratsiya', 'tomografiya', 'kon'],
  },
];

export const publicationTypeCounts: Record<PublicationType, number> = {
  Monografiya: 18,
  'Xalqaro jurnal': 114,
  Konferensiya: 56,
  'Patent / Atlas': 16,
};

export const scientificPublications: ScientificPublication[] = [
  {
    id: 'pub-01',
    title:
      'Markaziy Osiyo artezian havzalarining chuqur gidrodinamik rejimi va geotermal anomaliyalarini raqamli modellashtirish',
    authors: 'R. Alimov',
    year: 2024,
    type: 'Monografiya',
    journalOrPublisher: 'Fan va Texnologiya Nashriyoti, Toshkent (412 bet)',
    doi: '10.5281/zenodo.1094821',
    citationCount: 84,
    abstract:
      'Ushbu fundamental monografiyada Farg‘ona, Toshkentoldi va Zarafshon artezian havzalaridagi bosimli suv qatlamlarining termodinamik muvozanati, yoriqli kollektorlarda issiqlik-massa almashinuvi hamda sun’iy intellekt yordamida ko‘p qatlamli filtratsiya modellarini kalibrlash usullari yoritilgan.',
    keywords: ['artezian havza', 'geotermiya', '3D model', 'monografiya'],
    bibtexKey: 'alimov2024markaziy',
  },
  {
    id: 'pub-02',
    title:
      'Physics-Informed Neural Networks for Coupled Hydrothermal Convection in Fractured Basalt Aquifers of Tien Shan',
    authors: 'R. Alimov, S. Karimova, D. Bekchanov',
    year: 2023,
    type: 'Xalqaro jurnal',
    journalOrPublisher: 'Journal of Hydrology (Elsevier), Vol. 624, 129842',
    doi: '10.1016/j.jhydrol.2023.129842',
    citationCount: 62,
    abstract:
      'Tyan-Shan tog‘oldi yoriq zonalaridagi bazalt qatlamlarida geotermal konveksiya va yer osti suvlari bosim maydonini fizik qonuniyatlarga tayangan neyrotarmoqlar (PINN) yordamida prognozlash natijalari taqdim etilgan. Model kuzatuv quduqlaridagi ma’lumotlar bilan 96.4% aniqlikda mos keladi.',
    keywords: ['PINN', 'AI', 'geotermal konveksiya', 'bazalt', 'Elsevier'],
    bibtexKey: 'alimov2023pinn',
  },
  {
    id: 'pub-03',
    title:
      'Orolbo‘yi hududi yer osti suvlarining ekologik degradatsiyasi va chuchuk suv linzalarini muhofaza qilish strategiyasi',
    authors: 'R. Alimov, M. Tursunov',
    year: 2022,
    type: 'Xalqaro jurnal',
    journalOrPublisher: 'Environmental Earth Sciences (Springer), Vol. 81, pp. 114–129',
    doi: '10.1007/s12665-022-10244-8',
    citationCount: 97,
    abstract:
      'Orol dengizining qurishi oqibatida yuzaga kelgan gidrokimyoviy siljishlar, sho‘rlanish frontining chuqurlashuvi va mahalliy chuchuk suv linzalarini barqaror ekspluatatsiya qilishning ekologik me’yorlari asoslab berilgan.',
    keywords: ['orolboyi', 'ekologiya', 'shorlanish', 'chuchuk suv linzasi'],
    bibtexKey: 'alimov2022orolboyi',
  },
  {
    id: 'pub-04',
    title:
      'O‘zbekiston Respublikasi geotermal va mineral suv resurslarining raqamli gidrogeologik atlasi (1:500 000)',
    authors: 'R. Alimov va HYDROENGEO DM jamoasi',
    year: 2021,
    type: 'Patent / Atlas',
    journalOrPublisher: 'HYDROENGEO DM Davlat Kadastr Nashri · Patent № IAP 06482',
    doi: '10.5281/zenodo.5829104',
    citationCount: 53,
    abstract:
      'Respublika hududidagi barcha termal, mineral va sanoat yer osti suvlari konlarini qamrab olgan interaktiv GIS va tematik xaritalar to‘plami. Har bir havza uchun harorat gradienti, minerallashuv va debet ko‘rsatkichlari keltirilgan.',
    keywords: ['atlas', 'patent', 'mineral suvlar', 'geotermiya', 'HYDROENGEO'],
    bibtexKey: 'alimov2021atlas',
  },
  {
    id: 'pub-05',
    title:
      'Thermodynamic Equilibrium and Isotope Signatures of Deep Volcanic-Hydrothermal Fluids in the Chatkal-Kurama Belt',
    authors: 'R. Alimov, H. Yuldashev',
    year: 2020,
    type: 'Xalqaro jurnal',
    journalOrPublisher: 'Geothermics (Elsevier), Vol. 88, 101894',
    doi: '10.1016/j.geothermics.2020.101894',
    citationCount: 71,
    abstract:
      'Chatqol-Qurama mintaqasidagi paleovulqonogen massivlarda chuqur termal suvlarning kislorod va vodorod izotop tarkibi (δ18O, δ2H) o‘rganilib, suv-jins o‘zaro ta’sirining harorat ko‘rsatkichlari geotermometrlar orqali hisoblangan.',
    keywords: ['vulqonogen', 'izotop', 'geotermometr', 'chatqol', 'Geothermics'],
    bibtexKey: 'alimov2020thermodynamic',
  },
  {
    id: 'pub-06',
    title:
      'Chuqur karyerlar gidrogeologiyasi: Qizilqum konlarida drenaj tizimlarini optimallashtirishning matematik modeli',
    authors: 'R. Alimov, A. Niyazov',
    year: 2019,
    type: 'Konferensiya',
    journalOrPublisher: 'Xalqaro Tog‘-Kon va Gidrogeologiya Kongressi (IAH), Malaga — Toshkent',
    doi: '10.1144/iah.2019.042',
    citationCount: 38,
    abstract:
      'Yoriqli metamorfik jinslarda joylashgan chuqur ochiq konlarda suv bosimini pasaytirish quduqlarini optimal joylashtirish algoritmi va energiya tejamkor nasos rejimlari tahlil qilingan.',
    keywords: ['kon', 'drenaj', 'qizilqum', 'matematik model', 'sanoat'],
    bibtexKey: 'alimov2019karyer',
  },
  {
    id: 'pub-07',
    title:
      'Artezian suv qatlamlarida gidrodinamik bosim va seysmik-tektonik faollik o‘rtasidagi korrelyatsiya',
    authors: 'R. Alimov',
    year: 2016,
    type: 'Monografiya',
    journalOrPublisher: 'Akademik Nashriyot, 298 bet (I.M. Gubkin mukofoti laureati ishi)',
    doi: '10.5281/zenodo.3391042',
    citationCount: 118,
    abstract:
      'I.M. Gubkin nomidagi oliy ilmiy mukofotga sazovor bo‘lgan ushbu asarda tektonik kuchlanishlar va chuqur yer osti suvlari piezometrik sathining tebranishlari o‘rtasidagi fundamental bog‘liqlik isbotlab berilgan.',
    keywords: ['Gubkin mukofoti', 'tektonika', 'piezometriya', 'monografiya'],
    bibtexKey: 'alimov2016gubkin',
  },
  {
    id: 'pub-08',
    title:
      'Automated Piezometric Telemetry and Anomaly Detection for Urban Groundwater Protection',
    authors: 'R. Alimov, N. Saidova',
    year: 2025,
    type: 'Xalqaro jurnal',
    journalOrPublisher: 'Hydrogeology Journal (Springer), Vol. 33, pp. 410–426',
    doi: '10.1007/s10040-025-02819-3',
    citationCount: 19,
    abstract:
      'Shahar aglomeratsiyalarida yer osti suvlari sathi va kimyoviy tarkibini real vaqtda kuzatuvchi avtomatik datchiklar tarmog‘i hamda anomaliyalarni erta aniqlovchi sun’iy intellekt algoritmlari bayon etilgan.',
    keywords: ['telemetriya', 'ai', 'shahar gidrogeologiyasi', 'monitoring'],
    bibtexKey: 'alimov2025telemetry',
  },
];

export const researchMatchTopics: ResearchMatchTopic[] = [
  {
    id: 'water-resources',
    title: 'Yer osti suv resurslari',
    subtitle: 'Artezian havzalar, ichimlik suvi zaxiralari va piezometrik balans',
    summary:
      'Tog‘oldi infiltratsiya zonalari, ko‘p qatlamli artezian tizimlari va iqlim o‘zgarishi sharoitida chuchuk suv zaxiralarini qayta baholash bo‘yicha 38 yillik ilmiy maktab.',
    recommendedCategories: ['Gidrogeologiya'],
    keywords: ['artezian', 'chuchuk suv', 'zarafshon', 'fargona', 'ai', 'monitoring'],
    suggestedAngles: [
      'Farg‘ona va Zarafshon havzalarida sun’iy to‘yintirish (MAR) texnologiyalari',
      'PINN neyrotarmoqlari orqali 2040–2050 yillar suv balansi prognozi',
      'Kichik minerallashuvli suv linzalarini izotop usulida xaritalash',
    ],
    keyParameters: [
      { label: 'Kuzatuv quduqlari', value: '1,200+ nuqta' },
      { label: 'Chuqurlik diapazoni', value: '50 — 650 m' },
      { label: 'Model aniqligi', value: '96.4%' },
    ],
  },
  {
    id: 'ecological-safety',
    title: 'Ekologik xavfsizlik',
    subtitle: 'Orolbo‘yi degradatsiyasi, sho‘rlanish fronti va sanitar muhofaza',
    summary:
      'Butun jahon ekologiya akademiyasi akademigi sifatida Orolbo‘yi, Ustyurt va sanoat aglomeratsiyalarida gidroekologik xatarlarni kamaytirishga qaratilgan loyihalar.',
    recommendedCategories: ['Ekologiya'],
    keywords: ['ekologiya', 'orolboyi', 'shorlanish', 'ifloslanish', 'ohangaron'],
    suggestedAngles: [
      'Orol dengizi qurigan tubidan tarqalayotgan tuzlarning yer osti suvlariga ta’siri',
      'Chirchiq-Ohangaron sanoat belbog‘ida nitrat va og‘ir metallar migratsiyasi',
      'Cho‘l hududlarida ekologik barqaror suv olish me’yorlarini ishlab chiqish',
    ],
    keyParameters: [
      { label: 'Qamrov maydoni', value: '68,000+ km²' },
      { label: 'Muhofaza zonalari', value: '32 ta hudud' },
      { label: 'Tahlil elementlari', value: '42 ta ion/izotop' },
    ],
  },
  {
    id: 'geothermal-volcanic',
    title: 'Geotermal va vulqon jarayonlari',
    subtitle: 'Termal suvlar, magmatik gradient va balneologik konlar',
    summary:
      'Paleovulqonogen va tektonik faol yoriq zonalarida chuqur issiqlik oqimlari, bug‘-gidrotermal tizimlar va qayta tiklanuvchi geotermal energetika tadqiqotlari.',
    recommendedCategories: ['Geotermiya va Vulqonologiya'],
    keywords: ['geotermiya', 'vulqon', 'termal', 'bazalt', 'izotop', 'mineral'],
    suggestedAngles: [
      'Chatqol-Qurama va Toshkentoldi termal suvlarining ikkilamchi energetik salohiyati',
      'Vulqonogen yoriqlar bo‘ylab ko‘tariluvchi fluidlarda δ18O / δ2H izotop muvozanati',
      'Yuqori entalpiyali geotermal kollektorlarda korroziya va tuz cho‘kishini AI nazorati',
    ],
    keyParameters: [
      { label: 'Harorat diapazoni', value: '48 — 186 °C' },
      { label: 'Maksimal chuqurlik', value: '2,200 m' },
      { label: 'Issiqlik oqimi', value: '112 mVt/m²' },
    ],
  },
  {
    id: 'industrial-mining',
    title: 'Sanoat va kon loyihalari',
    subtitle: 'Chuqur karyer drenaji, muhandislik geologiyasi va chiqindi omborlari',
    summary:
      'Markaziy Qizilqum va Olmaliq tog‘-kon majmualarida suv bosimini boshqarish, qiyaliklar barqarorligi va texnogen suvlarni zararsizlantirish yechimlari.',
    recommendedCategories: ['Sanoat va Kon loyihalari'],
    keywords: ['kon', 'sanoat', 'qizilqum', 'olmaliq', 'drenaj', 'karyer'],
    suggestedAngles: [
      'Chuqur karyerlarda drenaj quduqlari energiya sarfini AI orqali 20%+ kamaytirish',
      'Chiqindi omborlari ostidagi geofizik elektr tomografiya monitoringi',
      'Kon suvlarini tozalash va texnik suv aylanmasiga qaytarish sxemalari',
    ],
    keyParameters: [
      { label: 'Energiya tejash', value: '22% gacha' },
      { label: 'Karyer chuqurligi', value: '780 m' },
      { label: 'Amaliy obyektlar', value: '10+ yirik kon' },
    ],
  },
];

export const aiKnowledgeBase: KnowledgeEntry[] = [
  {
    id: 'kb-hydroengeo',
    title: 'HYDROENGEO DM va tashkiliy rahbarlik',
    keywords: ['hydroengeo', 'direktor', 'rahbar', 'muassasa', 'tarmoq', 'kadastr'],
    answer:
      'Professor Rustamjon Alimov 2008–2021-yillarda HYDROENGEO DM (Gidrogeologiya va muhandislik geologiyasi davlat muassasasi) direktori sifatida faoliyat yuritgan. Uning rahbarligida O‘zbekistonning milliy yer osti suvlari monitoring tarmog‘i raqamlashtirilgan, 50 dan ortiq dala va sanoat loyihalari amalga oshirilgan hamda mamlakatning 1:500 000 masshtabdagi geotermal va mineral suvlar atlasi yaratilgan.',
    relatedTopics: ['Farg‘ona artezian havzasi', 'Raqamli kadastr', '50+ loyihalar'],
  },
  {
    id: 'kb-gubkin',
    title: 'I.M. Gubkin mukofoti va Ekologiya akademiyasi',
    keywords: ['gubkin', 'mukofot', 'akademik', 'ekologiya', 'unvon', 'orol'],
    answer:
      'Olim 2016-yilda chuqur artezian qatlamlaridagi gidrodinamik bosim va seysmik-tektonik jarayonlar bog‘liqligiga bag‘ishlangan fundamental monografiyasi uchun nufuzli I.M. Gubkin mukofotiga sazovor bo‘lgan. 2019-yilda esa Orolbo‘yi va Markaziy Osiyo suv havzalarining ekologik xavfsizligi bo‘yicha xizmatlari uchun Butun jahon ekologiya akademiyasining haqiqiy a’zosi (akademigi) etib saylangan.',
    relatedTopics: ['Gidrodinamik bosim', 'Orolbo‘yi ekologiyasi', 'Monografiyalar'],
  },
  {
    id: 'kb-geothermal',
    title: 'Geotermiya, vulqonogen jarayonlar va termal suvlar',
    keywords: ['geotermiya', 'vulqon', 'termal', 'issiq', 'magma', 'bazalt', 'chatqol', 'energiya'],
    answer:
      'Professorning geotermiya va paleovulqonologiya yo‘nalishidagi tadqiqotlari Chatqol-Qurama, Toshkentoldi va Surxondaryo yoriq zonalariga qaratilgan. Yoriqli bazalt kollektorlarida 74–186 °C gacha qiziydigan termal suvlarning konvektiv oqimi, δ18O/δ2H izotop tarkibi hamda issiqlik nasoslari va geotermal energetika uchun 34 MVt dan ortiq potensial ilmiy asoslangan.',
    relatedTopics: ['Chatqol-Qurama', 'Izotop tahlili', '3D Geotermiya modeli'],
  },
  {
    id: 'kb-ai',
    title: 'Sun’iy intellekt (AI) va raqamli gidrogeologik modellashtirish',
    keywords: ['ai', 'suniy intellekt', 'neyrotarmoq', 'pinn', 'model', 'prognoz', 'datchik'],
    answer:
      'Zamonaviy tadqiqotlarida professor fizik qonuniyatlarga tayangan neyrotarmoqlarni (PINN — Physics-Informed Neural Networks) MODFLOW gidrodinamik modellari bilan birlashtirgan. Zarafshon va Farg‘ona havzalari uchun yaratilgan raqamli egizak tizimi 2040–2050-yillargacha yer osti suvlari sathi va minerallashuvini 96.4% aniqlikda prognoz qilish imkonini beradi.',
    relatedTopics: ['PINN metodikasi', 'Zarafshon AI modeli', 'IoT piezometriya'],
  },
  {
    id: 'kb-publications',
    title: '200+ ilmiy nashrlar va hamkorlik imkoniyatlari',
    keywords: ['maqola', 'nashr', 'kitob', 'monografiya', 'scopus', 'shogird', 'hamkorlik', 'dissertatsiya'],
    answer:
      'Professor 200 dan ortiq ilmiy ishlar muallifi: shulardan 18 ta monografiya, 114 ta xalqaro jurnallardagi maqolalar (Elsevier, Springer), 56 ta kongress tezislari va 16 ta patent hamda gidrogeologik atlaslar tashkil etadi. Scopus tizimidagi h-indeksi 29 ga teng bo‘lib, uning rahbarligida 24 nafar fan doktori va nomzodlari tayyorlangan.',
    relatedTopics: ['Elsevier / Springer', 'BibTeX arxivi', 'Doktorantura'],
  },
  {
    id: 'kb-oil-ecology',
    title: 'Neft qazib olish gidrogeologiyasi va ekologik bio-muhofaza',
    keywords: ['neft', 'sarf', 'qazib olish', 'kachalka', 'rezervuar', 'ekologiya', 'parda', 'biosfera'],
    answer:
      'Neft va gaz konlarini ekspluatatsiya qilishda qatlam bosimini saqlash, kunlik neft sarfini muvozanatlash hamda uglevodorodlarning chuchuk yer osti suvlariga sizib chiqishini oldini olish muhim ahamiyatga ega. Professor rahbarligida ishlab chiqilgan geokimyoviy bio-parda va sanitar-o‘rmon muhofaza kamarlari suv resurslarini 98.4% tozalikda saqlash imkonini beradi.',
    relatedTopics: ['Neft kollektori', 'Bio-remediatsiya pardasi', '3D Ekologik muvozanat'],
  },
];

export const suggestedAiQuestions: string[] = [
  'HYDROENGEO DM rahbarligida qanday yirik loyihalar amalga oshirilgan?',
  'Geotermal va vulqonogen jarayonlar bo‘yicha asosiy ilmiy kashfiyotlar nimalardan iborat?',
  'Sun’iy intellekt (PINN) yer osti suvlarini modellashtirishda qanday qo‘llaniladi?',
  'Orolbo‘yi ekologik xavfsizligi va sho‘rlanish fronti bo‘yicha qanday yechimlar taklif etilgan?',
];
