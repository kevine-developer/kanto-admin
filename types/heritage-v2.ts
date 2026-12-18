export type HeritagePole =
  | 'HISTORY_KINGDOMS'
  | 'GREAT_FIGURES'
  | 'GEOGRAPHY_HERITAGE'
  | 'SYMBOLS_IDENTITY'
  | 'MYTHS_LEGENDARY';

export type HeritageDisplayLayout =
  | 'TIMELINE'
  | 'MAP'
  | 'MUSEUM'
  | 'GRID'
  | 'PORTRAIT'
  | 'NARRATIVE';

export type HeritageEntryType =
  | 'KINGDOM'
  | 'DYNASTY'
  | 'SOVEREIGN'
  | 'HISTORICAL_PLACE'
  | 'PERSONALITY'
  | 'PROVINCE'
  | 'REGION'
  | 'NATURAL_SITE'
  | 'ENDEMIC_SPECIES'
  | 'NATIONAL_SYMBOL'
  | 'CONSTITUTION'
  | 'INSTITUTION'
  | 'HISTORICAL_DATE'
  | 'BANKNOTE'
  | 'PRESIDENT'
  | 'MYTH'
  | 'LEGEND'
  | 'ORAL_TRADITION';

export type EpistemicStatus =
  | 'HISTORICAL_FACT'
  | 'HISTORICAL_HYPOTHESIS'
  | 'ORAL_TRADITION'
  | 'LEGEND'
  | 'ANCESTRAL_BELIEF';

export type ContentLocale = 'FR' | 'MG';

export type HeritageTranslationStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'PUBLISHED'
  | 'ARCHIVED';

export type SourceType =
  | 'BOOK'
  | 'ARCHIVE'
  | 'CONSTITUTION'
  | 'LAW'
  | 'ACADEMIC_PAPER'
  | 'ORAL_CORPUS'
  | 'INSTITUTION'
  | 'MUSEUM';

export type SourceReliabilityTier =
  | 'PRIMARY_OFFICIAL'
  | 'ACADEMIC_VERIFIED'
  | 'CURATED_EDITORIAL'
  | 'ORAL_ARCHIVE';

export interface HeritageCategoryItem {
  id: string;
  slug: string;
  pole: HeritagePole;
  parentId?: string | null;
  titleFr: string;
  titleMg: string;
  subtitleFr?: string | null;
  subtitleMg?: string | null;
  descriptionFr?: string | null;
  descriptionMg?: string | null;
  icon?: string | null;
  accentColor?: string | null;
  coverImageUrl?: string | null;
  defaultLayout: HeritageDisplayLayout;
  orderIndex: number;
  isActive: boolean;
  _count?: { entries: number };
}

export interface HeritageTranslationItem {
  id?: string;
  entryId?: string;
  locale: ContentLocale;
  status: HeritageTranslationStatus;
  title: string;
  subtitle?: string | null;
  summary: string;
  sections?: Record<string, unknown>[];
  keyFacts: string[];
  epistemicNote?: string | null;
  publishedAt?: string | null;
}

export interface SourceItem {
  id: string;
  code?: string | null;
  title: string;
  authorOrOrg: string;
  publicationYear?: number | null;
  sourceType: SourceType;
  reliabilityTier: SourceReliabilityTier;
  url?: string | null;
  isbnOrRef?: string | null;
  verifiedAt?: string | null;
  notes?: string | null;
  _count?: { entries: number };
}

export interface HeritageEntrySourceLink {
  id: string;
  entryId: string;
  sourceId: string;
  citationDetail?: string | null;
  orderIndex: number;
  source: SourceItem;
}

export interface AtlasRegionItem {
  id: string;
  name: string;
  code?: string | null;
  slug?: string | null;
  capital?: string | null;
  provinceCode?: string | null;
  provinceName?: string | null;
  districts: string[];
  areaKm2?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  entriesCount?: number;
}

export interface HeritageEntryAdminItem {
  id: string;
  slug: string;
  categoryId: string;
  category?: HeritageCategoryItem;
  entryType: HeritageEntryType;
  epistemicStatus: EpistemicStatus;
  era?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  displayPeriod?: string | null;
  regionId?: string | null;
  region?: AtlasRegionItem | null;
  latitude?: number | null;
  longitude?: number | null;
  imageUrl?: string | null;
  imageUrlVerso?: string | null;
  imageCredit?: string | null;
  imageLicense?: string | null;
  audioUrl?: string | null;
  authorId?: string | null;
  linkedConteId?: string | null;
  legacySourceTable?: string | null;
  legacySourceId?: string | null;
  isFeatured: boolean;
  orderIndex: number;
  viewCount: number;
  likesCount: number;
  translations: HeritageTranslationItem[];
  sources: HeritageEntrySourceLink[];
  learningLinks?: {
    id: string;
    lessonId: string;
    noteFr?: string | null;
    noteMg?: string | null;
    lesson: {
      id: string;
      slug: string;
      title: string;
      titleMg: string;
      track?: { title: string };
    };
  }[];
  _count?: {
    civicQuestions: number;
    trueFalseQuestions: number;
    riddleQuestions: number;
    learningLinks: number;
  };
}

export interface HeritageOverviewResponse {
  categories: HeritageCategoryItem[];
  stats: {
    categoriesCount: number;
    entriesCount: number;
    publishedFr: number;
    publishedMg: number;
    sourcesCount: number;
  };
}

export const POLE_LABELS: Record<HeritagePole, string> = {
  HISTORY_KINGDOMS: 'Pôle A — Histoire & Royaumes',
  GREAT_FIGURES: 'Pôle B — Grandes Figures',
  GEOGRAPHY_HERITAGE: 'Pôle C — Géographie & Patrimoine',
  SYMBOLS_IDENTITY: 'Pôle D — Symboles & Identité',
  MYTHS_LEGENDARY: 'Pôle E — Mythes & Traditions orales',
};

export const EPISTEMIC_LABELS: Record<
  EpistemicStatus,
  { label: string; variant: 'accent' | 'info' | 'warning' | 'neutral' }
> = {
  HISTORICAL_FACT: { label: 'Fait historique vérifié', variant: 'accent' },
  HISTORICAL_HYPOTHESIS: { label: 'Hypothèse historiographique', variant: 'info' },
  ORAL_TRADITION: { label: 'Tradition orale', variant: 'warning' },
  LEGEND: { label: 'Récit légendaire', variant: 'neutral' },
  ANCESTRAL_BELIEF: { label: 'Croyance ancestrale', variant: 'neutral' },
};
