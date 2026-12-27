/**
 * Pure data mapping, preference ranking, match-reason generation, and state
 * reducer helpers for `FIND YOUR CIRCLE` (Discover. Swipe. Connect.).
 * Tested directly with `node:test` — zero DOM dependencies.
 */

import { INITIATIVES, type Initiative, type InitiativeCategory } from '../../data/initiatives';
import { SITE_IMAGES } from '../../data/site';

export type CircleAudienceId =
  | 'undergraduate'
  | 'postgraduate'
  | 'professional'
  | 'founder'
  | 'creative';

export type CircleGoalId =
  | 'speaking'
  | 'entrepreneurship'
  | 'fieldwork'
  | 'networking'
  | 'career'
  | 'leadership'
  | 'global';

export interface CircleCardData {
  id: string;
  name: string;
  kicker: string;
  description: string;
  whatYouDo: string;
  category: Exclude<InitiativeCategory, 'all'>;
  categoryLabel: string;
  audience: string[];
  audienceTags: CircleAudienceId[];
  goalTags: CircleGoalId[];
  benefits: string[];
  format: string;
  eligibility: string;
  image: string;
  imageAlt: string;
  officialUrl: string;
  internalRoute?: string;
  ctaLabel: string;
  availabilityStatus: string;
}

export const CIRCLE_AUDIENCE_OPTIONS: { id: CircleAudienceId; label: string }[] = [
  { id: 'undergraduate', label: 'Undergraduate student' },
  { id: 'postgraduate', label: 'Postgraduate student' },
  { id: 'professional', label: 'Working professional' },
  { id: 'founder', label: 'Founder or entrepreneur' },
  { id: 'creative', label: 'Creative professional' },
];

export const CIRCLE_GOAL_OPTIONS: { id: CircleGoalId; label: string }[] = [
  { id: 'speaking', label: 'Public speaking & communication' },
  { id: 'entrepreneurship', label: 'Entrepreneurship' },
  { id: 'fieldwork', label: 'Practical industry experience' },
  { id: 'networking', label: 'Networking & community' },
  { id: 'career', label: 'Career development' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'global', label: 'International exposure' },
];

const CARD_META: Record<
  string,
  {
    audienceTags: CircleAudienceId[];
    goalTags: CircleGoalId[];
    image: string;
    imageAlt: string;
    status: string;
  }
> = {
  'core-student-community': {
    audienceTags: ['undergraduate', 'postgraduate'],
    goalTags: ['speaking', 'networking', 'career'],
    image: SITE_IMAGES.communityDebateStage,
    imageAlt: 'Student presenting in a structured public speaking round',
    status: 'Ongoing · 100% Free',
  },
  'fluency-weekend-sessions': {
    audienceTags: ['undergraduate', 'postgraduate', 'professional'],
    goalTags: ['speaking', 'leadership'],
    image: SITE_IMAGES.heroYouthMomentum,
    imageAlt: 'Young speakers practicing collaborative dialogue',
    status: 'Weekly · 100% Free',
  },
  'inspiretalk-leadership': {
    audienceTags: ['undergraduate', 'postgraduate', 'professional', 'founder'],
    goalTags: ['leadership', 'career', 'entrepreneurship'],
    image: SITE_IMAGES.communityDebateStage,
    imageAlt: 'Leader sharing practical insights on stage',
    status: 'Announcements on LinkedIn',
  },
  'theatre-group': {
    audienceTags: ['undergraduate', 'postgraduate', 'creative'],
    goalTags: ['speaking', 'networking'],
    image: SITE_IMAGES.communityCircleGather,
    imageAlt: 'Expressive peers gathered in a storytelling circle',
    status: 'Open to Members',
  },
  'mind-nutrients': {
    audienceTags: ['undergraduate', 'postgraduate', 'professional'],
    goalTags: ['career', 'leadership', 'entrepreneurship'],
    image: SITE_IMAGES.startupBuildersTable,
    imageAlt: 'Focused peer group discussing strategy and tools',
    status: 'Invite-Only Cohort',
  },
  'linkedin-personal-branding': {
    audienceTags: ['undergraduate', 'postgraduate', 'professional', 'creative'],
    goalTags: ['career', 'networking'],
    image: SITE_IMAGES.heroYouthMomentum,
    imageAlt: 'Professionals reviewing career positioning together',
    status: 'Included in Ecosystem',
  },
  'blueprint-syndicate': {
    audienceTags: ['undergraduate', 'postgraduate', 'founder', 'creative'],
    goalTags: ['entrepreneurship', 'fieldwork', 'leadership'],
    image: SITE_IMAGES.startupBuildersTable,
    imageAlt: 'Builders collaborating on venture models at a studio table',
    status: 'Open via Application Form',
  },
  'start-up-group': {
    audienceTags: ['founder', 'undergraduate', 'postgraduate', 'professional'],
    goalTags: ['entrepreneurship', 'networking', 'leadership'],
    image: SITE_IMAGES.startupBuildersTable,
    imageAlt: 'Early-stage founders sketching startup concepts',
    status: 'Open via Application Form',
  },
  'live-projects': {
    audienceTags: ['undergraduate', 'postgraduate'],
    goalTags: ['fieldwork', 'career', 'leadership'],
    image: SITE_IMAGES.fieldLabRetailAudit,
    imageAlt: 'Contemporary retail space used in the Field Lab audit walkthrough',
    status: 'Simulator Live Now',
  },
  'interactup-professionals': {
    audienceTags: ['professional', 'postgraduate', 'founder'],
    goalTags: ['networking', 'career', 'leadership'],
    image: SITE_IMAGES.communityCircleGather,
    imageAlt: 'Working professionals networking in a bright courtyard',
    status: 'Ongoing · Online & Offline',
  },
  'interactup-social': {
    audienceTags: ['undergraduate', 'postgraduate', 'creative'],
    goalTags: ['networking', 'leadership', 'fieldwork'],
    image: SITE_IMAGES.universityImmersionDelhi,
    imageAlt: 'Student volunteers collaborating during a campus drive',
    status: 'Ongoing via Announcements',
  },
  'connect-circle': {
    audienceTags: ['undergraduate', 'postgraduate', 'professional', 'creative'],
    goalTags: ['networking'],
    image: SITE_IMAGES.communityCircleGather,
    imageAlt: 'Friendly peer circle talking outdoors in natural sunlight',
    status: 'Ongoing · 100% Free',
  },
  'interactup-international': {
    audienceTags: ['undergraduate', 'postgraduate', 'professional'],
    goalTags: ['global', 'networking', 'speaking'],
    image: SITE_IMAGES.universityImmersionDelhi,
    imageAlt: 'Delegates collaborating in a global youth summit cohort',
    status: 'Monthly Global Meets',
  },
};

function mapInitiativeToCard(init: Initiative): CircleCardData {
  const meta = CARD_META[init.id] ?? {
    audienceTags: ['undergraduate', 'postgraduate'],
    goalTags: ['networking'],
    image: SITE_IMAGES.communityCircleGather,
    imageAlt: `${init.title} at InteractUp`,
    status: init.access,
  };
  return {
    id: init.id,
    name: init.title,
    kicker: init.kicker,
    description: init.summary,
    whatYouDo: init.benefits[0] ?? init.summary,
    category: init.category,
    categoryLabel: init.categoryLabel,
    audience: init.audience,
    audienceTags: meta.audienceTags,
    goalTags: meta.goalTags,
    benefits: init.benefits,
    format: init.format,
    eligibility: init.access,
    image: meta.image,
    imageAlt: meta.imageAlt,
    officialUrl: init.ctaUrl,
    internalRoute: init.internalRoute,
    ctaLabel: init.ctaLabel,
    availabilityStatus: meta.status,
  };
}

export const ALL_CIRCLE_CARDS: CircleCardData[] = INITIATIVES.map(mapInitiativeToCard);

/** Orders verified cards so initiatives matching selected preferences appear first (never deleting any). */
export function rankCircleCards(
  cards: CircleCardData[],
  audience: CircleAudienceId | null,
  goals: CircleGoalId[]
): CircleCardData[] {
  if (!audience && goals.length === 0) return [...cards];

  return [...cards].sort((a, b) => {
    const score = (c: CircleCardData) => {
      let s = 0;
      if (audience && c.audienceTags.includes(audience)) s += 2;
      for (const g of goals) {
        if (c.goalTags.includes(g)) s += 3;
      }
      return s;
    };
    return score(b) - score(a);
  });
}

/** Generates a transparent plain-language reason strictly from verified tags & audience data. */
export function buildMatchReason(
  card: CircleCardData,
  audience: CircleAudienceId | null,
  goals: CircleGoalId[]
): string {
  const matchedGoals = goals
    .filter((g) => card.goalTags.includes(g))
    .map((g) => CIRCLE_GOAL_OPTIONS.find((o) => o.id === g)?.label.toLowerCase())
    .filter(Boolean);
  const audienceMatch =
    audience && card.audienceTags.includes(audience)
      ? CIRCLE_AUDIENCE_OPTIONS.find((o) => o.id === audience)?.label.toLowerCase()
      : null;

  if (matchedGoals.length > 0 && audienceMatch) {
    return `Aligned with ${audienceMatch} participation and ${matchedGoals.slice(0, 2).join(' & ')}.`;
  }
  if (matchedGoals.length > 0) {
    return `Covers ${matchedGoals.slice(0, 2).join(' and ')}.`;
  }
  if (audienceMatch) {
    return `Open to ${audienceMatch}s (${card.eligibility}).`;
  }
  return `Listed under ${card.categoryLabel} · ${card.format}.`;
}

export type CircleDecisionType = 'interested' | 'passed';

export interface CircleHistoryEntry {
  cardId: string;
  decision: CircleDecisionType;
  prevIndex: number;
}

export interface CircleSessionState {
  stage: 'intro' | 'preferences' | 'deck' | 'results';
  audience: CircleAudienceId | null;
  goals: CircleGoalId[];
  currentIndex: number;
  interestedIds: string[];
  passedIds: string[];
  savedIds: string[];
  history: CircleHistoryEntry[];
}

export const INITIAL_CIRCLE_STATE: CircleSessionState = {
  stage: 'intro',
  audience: null,
  goals: [],
  currentIndex: 0,
  interestedIds: [],
  passedIds: [],
  savedIds: [],
  history: [],
};

export function recordCircleDecision(
  state: CircleSessionState,
  cardId: string,
  decision: CircleDecisionType,
  totalCards: number
): CircleSessionState {
  const interestedIds =
    decision === 'interested'
      ? Array.from(new Set([...state.interestedIds, cardId]))
      : state.interestedIds.filter((id) => id !== cardId);
  const passedIds =
    decision === 'passed'
      ? Array.from(new Set([...state.passedIds, cardId]))
      : state.passedIds.filter((id) => id !== cardId);

  const nextIndex = state.currentIndex + 1;
  const done = nextIndex >= totalCards;

  return {
    ...state,
    interestedIds,
    passedIds,
    currentIndex: Math.min(nextIndex, totalCards),
    stage: done ? 'results' : 'deck',
    history: [...state.history, { cardId, decision, prevIndex: state.currentIndex }],
  };
}

export function undoCircleDecision(state: CircleSessionState): CircleSessionState {
  if (state.history.length === 0) return state;
  const last = state.history[state.history.length - 1];
  return {
    ...state,
    interestedIds: state.interestedIds.filter((id) => id !== last.cardId),
    passedIds: state.passedIds.filter((id) => id !== last.cardId),
    currentIndex: last.prevIndex,
    stage: 'deck',
    history: state.history.slice(0, -1),
  };
}

export function toggleSavedCircleCard(state: CircleSessionState, cardId: string): CircleSessionState {
  const exists = state.savedIds.includes(cardId);
  return {
    ...state,
    savedIds: exists
      ? state.savedIds.filter((id) => id !== cardId)
      : [...state.savedIds, cardId],
  };
}

export const CIRCLE_STORAGE_KEY = 'interactup_find_circle_v1';

export function loadCircleState(): CircleSessionState {
  if (typeof window === 'undefined') return INITIAL_CIRCLE_STATE;
  try {
    const raw = window.localStorage.getItem(CIRCLE_STORAGE_KEY);
    if (!raw) return INITIAL_CIRCLE_STATE;
    const parsed = JSON.parse(raw) as Partial<CircleSessionState>;
    return {
      ...INITIAL_CIRCLE_STATE,
      ...parsed,
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      interestedIds: Array.isArray(parsed.interestedIds) ? parsed.interestedIds : [],
      passedIds: Array.isArray(parsed.passedIds) ? parsed.passedIds : [],
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return INITIAL_CIRCLE_STATE;
  }
}

export function saveCircleState(state: CircleSessionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CIRCLE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
