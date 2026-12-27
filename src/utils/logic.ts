import { type Initiative, type InitiativeCategory } from '../data/initiatives';
import {
  type Opportunity,
  type OpportunityAudience,
  type OpportunityMode,
  type OpportunityStatus,
  type OpportunityType,
} from '../data/opportunities';
import { IMMERSION_PRICING } from '../data/colleges';
import { type AuditEntry, type SeverityLevel } from '../data/fieldLab';

export function filterInitiatives(
  items: Initiative[],
  category: InitiativeCategory,
  searchQuery: string
): Initiative[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCat = category === 'all' || item.category === category;
    if (!matchesCat) return false;
    if (!q) return true;
    const haystack = [
      item.title,
      item.kicker,
      item.categoryLabel,
      item.summary,
      item.description,
      ...item.audience,
      ...item.benefits,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export interface OpportunityFilterState {
  type: OpportunityType;
  audience: OpportunityAudience;
  category: string;
  mode: OpportunityMode;
  status: OpportunityStatus;
  query: string;
  savedOnly: boolean;
  savedIds: string[];
}

export function filterOpportunities(
  items: Opportunity[],
  filters: OpportunityFilterState
): Opportunity[] {
  const q = filters.query.trim().toLowerCase();
  const savedSet = new Set(filters.savedIds);

  return items.filter((item) => {
    if (filters.savedOnly && !savedSet.has(item.id)) return false;
    if (filters.type !== 'all' && item.type !== filters.type) return false;
    if (filters.audience !== 'all' && !item.audience.includes(filters.audience)) return false;
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.mode !== 'all' && item.mode !== filters.mode) return false;
    if (filters.status !== 'all' && item.status !== filters.status) return false;
    if (!q) return true;
    const haystack = [
      item.title,
      item.type,
      item.category,
      item.locationLabel,
      item.eligibility,
      item.description,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function calculateImmersionEstimate(cohortSize: number, durationDays: number) {
  const safeCohort = Math.max(
    IMMERSION_PRICING.minStudents,
    Math.min(IMMERSION_PRICING.maxStudents, Math.round(cohortSize))
  );
  const safeDays = Math.max(2, Math.min(7, Math.round(durationDays)));
  const perStudent = safeDays * IMMERSION_PRICING.ratePerStudentPerDay;
  const totalCohort = perStudent * safeCohort;

  return {
    cohortSize: safeCohort,
    durationDays: safeDays,
    ratePerStudentPerDay: IMMERSION_PRICING.ratePerStudentPerDay,
    perStudent,
    totalCohort,
  };
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export interface AuditAnalysisSummary {
  totalZones: number;
  inspectedCount: number;
  compliantCount: number;
  attentionCount: number;
  criticalCount: number;
  severityCounts: Record<SeverityLevel, number>;
  categoryCounts: { category: string; count: number; issues: number }[];
  readinessScore: number;
  priorityFindings: AuditEntry[];
}

export function computeAuditAnalysis(entries: AuditEntry[]): AuditAnalysisSummary {
  const totalZones = entries.length;
  const inspectedCount = entries.filter((e) => e.inspected).length;
  const compliantCount = entries.filter((e) => e.status === 'Compliant').length;
  const attentionCount = entries.filter((e) => e.status === 'Needs Attention').length;
  const criticalCount = entries.filter((e) => e.status === 'Critical Issue').length;

  const severityCounts: Record<SeverityLevel, number> = {
    High: 0,
    Medium: 0,
    Low: 0,
  };

  const categoryMap = new Map<string, { count: number; issues: number }>();

  for (const entry of entries) {
    if (entry.status !== 'Compliant') {
      severityCounts[entry.severity] += 1;
    }
    const existing = categoryMap.get(entry.category) || { count: 0, issues: 0 };
    existing.count += 1;
    if (entry.status !== 'Compliant') {
      existing.issues += 1;
    }
    categoryMap.set(entry.category, existing);
  }

  // Deterministic transparent rubric for the fictional demonstration store:
  // Compliant = 100 pts, Needs Attention = 65 pts, Critical Issue = 20 pts
  const totalPoints = entries.reduce((sum, entry) => {
    if (entry.status === 'Compliant') return sum + 100;
    if (entry.status === 'Needs Attention') return sum + 65;
    return sum + 20;
  }, 0);

  const readinessScore = totalZones > 0 ? Math.round(totalPoints / totalZones) : 0;

  const severityRank: Record<SeverityLevel, number> = { High: 3, Medium: 2, Low: 1 };
  const priorityFindings = [...entries]
    .filter((e) => e.status !== 'Compliant')
    .sort((a, b) => severityRank[b.severity] - severityRank[a.severity]);

  return {
    totalZones,
    inspectedCount,
    compliantCount,
    attentionCount,
    criticalCount,
    severityCounts,
    categoryCounts: [...categoryMap.entries()].map(([category, vals]) => ({
      category,
      ...vals,
    })),
    readinessScore,
    priorityFindings,
  };
}

export interface EnquiryFormValues {
  organization: string;
  contactName: string;
  email: string;
  phone: string;
  details: string;
  cohortSize?: string;
}

export type EnquiryFormErrors = Partial<Record<keyof EnquiryFormValues, string>>;

export function validateEnquiryForm(values: EnquiryFormValues): EnquiryFormErrors {
  const errors: EnquiryFormErrors = {};
  if (!values.organization.trim() || values.organization.trim().length < 2) {
    errors.organization = 'Please enter your institution or organization name.';
  }
  if (!values.contactName.trim() || values.contactName.trim().length < 2) {
    errors.contactName = 'Please enter a contact person name.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!values.email.trim() || !emailRegex.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  const digits = values.phone.replace(/\D/g, '');
  if (values.phone.trim() && digits.length < 10) {
    errors.phone = 'Please enter a valid phone number (at least 10 digits).';
  }
  if (!values.details.trim() || values.details.trim().length < 10) {
    errors.details = 'Please share a short note about your objective (min 10 characters).';
  }
  return errors;
}

export const SAVED_STORAGE_KEY = 'interactup_saved_opportunities_v1';

export function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleSavedId(currentIds: string[], id: string): string[] {
  const exists = currentIds.includes(id);
  const next = exists ? currentIds.filter((item) => item !== id) : [...currentIds, id];
  try {
    window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
  return next;
}
