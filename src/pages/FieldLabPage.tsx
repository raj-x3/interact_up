import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_RECOMMENDATIONS,
  FIELD_LAB_SIMULATION_NOTICE,
  ISSUE_CATEGORIES,
  MISSION_BRIEF,
  PROJECT_TRACKS,
  STORE_ZONES,
  type AuditEntry,
  type AuditObservationStatus,
  type IssueCategory,
  type SeverityLevel,
} from '../data/fieldLab';
import { SITE_IMAGES, SITE_LINKS } from '../data/site';
import { SafeImage } from '../components/SafeImage';
import { computeAuditAnalysis } from '../utils/logic';
import { downloadMysteryAuditPdf } from '../utils/pdfReport';

type LabStage = 1 | 2 | 3 | 4 | 5;

const STAGE_META: { step: LabStage; label: string }[] = [
  { step: 1, label: 'Mission Brief' },
  { step: 2, label: 'Observation' },
  { step: 3, label: 'Audit Checklist' },
  { step: 4, label: 'Analysis' },
  { step: 5, label: 'Report' },
];

function createInitialEntries(): AuditEntry[] {
  return STORE_ZONES.map((zone) => ({
    zoneId: zone.id,
    zoneName: zone.name,
    category: zone.category,
    status: zone.defaultStatus,
    severity: zone.defaultSeverity,
    notes: zone.sampleNote,
    recommendation: DEFAULT_RECOMMENDATIONS[zone.id] || '',
    inspected: false,
  }));
}

export function FieldLabPage() {
  const [selectedTrackId, setSelectedTrackId] = useState<string>('mystery-audit');
  const [stage, setStage] = useState<LabStage>(1);
  const [activeZoneId, setActiveZoneId] = useState<string>(STORE_ZONES[0].id);
  const [entries, setEntries] = useState<AuditEntry[]>(() => createInitialEntries());
  const [auditorName, setAuditorName] = useState<string>('');
  const [downloadConfirm, setDownloadConfirm] = useState<string | null>(null);
  const simRef = useRef<HTMLElement>(null);

  const goToStage = (nextStage: LabStage) => {
    setStage(nextStage);
    requestAnimationFrame(() => {
      simRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const selectedTrack =
    PROJECT_TRACKS.find((t) => t.id === selectedTrackId) || PROJECT_TRACKS[0];
  const activeZone = STORE_ZONES.find((z) => z.id === activeZoneId) || STORE_ZONES[0];
  const analysis = useMemo(() => computeAuditAnalysis(entries), [entries]);

  const inspectedCount = entries.filter((e) => e.inspected).length;

  const markZoneInspected = (zoneId: string) => {
    setActiveZoneId(zoneId);
    setEntries((prev) =>
      prev.map((entry) =>
        entry.zoneId === zoneId ? { ...entry, inspected: true } : entry
      )
    );
  };

  const updateEntry = (zoneId: string, patch: Partial<AuditEntry>) => {
    setEntries((prev) =>
      prev.map((entry) =>
        entry.zoneId === zoneId ? { ...entry, ...patch, inspected: true } : entry
      )
    );
  };

  const handleRestart = () => {
    setEntries(createInitialEntries());
    setActiveZoneId(STORE_ZONES[0].id);
    setStage(1);
    setDownloadConfirm(null);
  };

  const handleDownloadPdf = () => {
    const fileName = downloadMysteryAuditPdf(entries, auditorName.trim() || 'Simulation Observer');
    setDownloadConfirm(`Downloaded ${fileName}`);
  };

  return (
    <div className="bg-[#FAF8F4] min-h-[85vh] py-10 lg:py-14">
      <div className="editorial-container space-y-8">
        {/* Header & Honest Simulation Disclosure */}
        <header className="space-y-4 max-w-3xl">
          <p className="text-xs font-medium tracking-[0.04em] text-[#1D4ED8]">
            InteractUp Field Lab
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.04] text-[#0F172A]">
            Experience the work before you join.
          </h1>
          <p className="text-base text-[#334155] leading-relaxed">
            Preview how student cohorts execute on-ground assignments through our interactive
            Mystery Audit simulation—from briefing and store inspection to checklist scoring and a
            downloadable PDF report.
          </p>
          <p className="text-xs text-[#92400E] bg-[#FEF3C7]/70 border border-[#F59E0B]/40 rounded-sm px-4 py-2.5 leading-relaxed">
            {FIELD_LAB_SIMULATION_NOTICE}
          </p>
        </header>

        {/* Project Track Selector */}
        <section aria-label="Live project tracks" className="space-y-4 pb-8 border-b border-[#E2DDD3]">
          <p className="text-xs font-medium text-[#5C6677]">Select Real-World Project Track</p>
          <div className="flex flex-wrap gap-2">
            {PROJECT_TRACKS.map((track) => {
              const active = track.id === selectedTrackId;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => setSelectedTrackId(track.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#F3EFE8] text-[#334155] hover:bg-[#E2DDD3]/70'
                  }`}
                >
                  {track.title}
                </button>
              );
            })}
          </div>
        </section>

        {/* Non-simulator Track Overview */}
        {!selectedTrack.simulatorAvailable ? (
          <section className="bg-[#F3EFE8] border border-[#E2DDD3] rounded-sm p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-medium text-[#5C6677]">{selectedTrack.statusLabel}</p>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                {selectedTrack.title}
              </h2>
              <p className="text-base text-[#334155] leading-relaxed">{selectedTrack.summary}</p>
              <p className="text-sm text-[#5C6677]">Scope: {selectedTrack.scope}</p>
              <div className="flex flex-wrap gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTrackId('mystery-audit')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer"
                >
                  Launch Mystery Audit Simulation
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href={SITE_LINKS.whatsappDirect}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] border border-[#0F172A]/25 hover:border-[#0F172A] rounded-sm"
                >
                  Enquire about this track
                </a>
              </div>
            </div>
            <div className="lg:col-span-5 space-y-4 lg:border-l lg:border-[#E2DDD3] lg:pl-8">
              <h3 className="text-xs font-semibold text-[#0F172A]">Typical Field Deliverables</h3>
              <ul className="space-y-3 text-sm text-[#334155]">
                {selectedTrack.deliverables.map((d, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">0{i + 1}</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[#5C6677] pt-3">
                Note: Only the Mystery Audit interactive simulator is implemented in this release.
                Other tracks are documented here for programme discovery and future simulation
                expansion.
              </p>
            </div>
          </section>
        ) : (
          /* FULL 5-STAGE MYSTERY AUDIT SIMULATOR */
          <section
            ref={simRef}
            className="space-y-7 scroll-mt-20"
            aria-label="Mystery Audit Interactive Simulation"
          >
            {/* Step progress rail */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2DDD3]">
              <nav aria-label="Simulation stages" className="flex flex-wrap items-center gap-2">
                {STAGE_META.map((item) => {
                  const isCurrent = stage === item.step;
                  const isDone = stage > item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => goToStage(item.step)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                        isCurrent
                          ? 'bg-[#1D4ED8] text-white'
                          : isDone
                          ? 'bg-[#EFF4FF] text-[#1D4ED8]'
                          : 'bg-[#F3EFE8] text-[#5C6677] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="font-mono tabular-nums">0{item.step}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C6677] hover:text-[#0F172A] cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Restart simulation
              </button>
            </div>

            {/* STAGE 1: MISSION BRIEF */}
            {stage === 1 && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-6 space-y-6">
                  <div className="space-y-2">
                    <p className="font-mono text-xs text-[#5C6677] tabular-nums">
                      Stage 01 · {MISSION_BRIEF.code}
                    </p>
                    <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#0F172A]">
                      {MISSION_BRIEF.title}
                    </h2>
                    <p className="text-sm font-medium text-[#1D4ED8]">{MISSION_BRIEF.storeName}</p>
                    <p className="text-xs text-[#5C6677]">{MISSION_BRIEF.location}</p>
                  </div>

                  <p className="text-base text-[#334155] leading-relaxed">
                    {MISSION_BRIEF.objective}
                  </p>

                  <div className="space-y-3 pt-4 border-t border-[#E2DDD3]">
                    <h3 className="text-xs font-semibold text-[#0F172A]">Field Protocol</h3>
                    <ul className="space-y-2.5 text-sm text-[#334155]">
                      {MISSION_BRIEF.rules.map((rule, i) => (
                        <li key={i} className="flex gap-3">
                          <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                            0{i + 1}
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 space-y-2 max-w-sm">
                    <label
                      htmlFor="observer-name"
                      className="block text-xs font-medium text-[#334155]"
                    >
                      Observer Name (appears on your PDF report, optional)
                    </label>
                    <input
                      id="observer-name"
                      type="text"
                      value={auditorName}
                      onChange={(e) => setAuditorName(e.target.value)}
                      placeholder="e.g. Aarav Mehta"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      markZoneInspected(STORE_ZONES[0].id);
                      goToStage(2);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer"
                  >
                    Start Store Observation
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="lg:col-span-6 space-y-3">
                  <div className="overflow-hidden rounded-sm aspect-[16/10] bg-[#E2DDD3]">
                    <SafeImage
                      src={SITE_IMAGES.fieldLabRetailAudit}
                      alt="Fictional coffee and lifestyle store used in the Mystery Audit simulation"
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs text-[#5C6677]">
                    6 inspectable store zones · Estimated {MISSION_BRIEF.durationEstimate} · Demo
                    only
                  </p>
                </div>
              </div>
            )}

            {/* STAGE 2: INTERACTIVE OBSERVATION */}
            {stage === 2 && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                      Stage 02 · Inspect the store environment
                    </h2>
                    <p className="text-sm text-[#5C6677] mt-1">
                      Select any numbered marker on the photograph or in the zone list to inspect
                      what an unannounced observer notices.
                    </p>
                  </div>
                  <p className="text-xs font-mono text-[#1D4ED8] tabular-nums shrink-0">
                    Inspected: {inspectedCount} / {STORE_ZONES.length} zones
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Spatial interactive store photograph */}
                  <div className="lg:col-span-8">
                    <div className="relative overflow-hidden rounded-sm aspect-[16/9] bg-[#E2DDD3]">
                      <SafeImage
                        src={SITE_IMAGES.fieldLabRetailAudit}
                        alt="Interactive store interior with clickable inspection markers"
                        className="w-full h-full object-cover"
                      />
                      {STORE_ZONES.map((zone, idx) => {
                        const entry = entries.find((e) => e.zoneId === zone.id);
                        const isActive = zone.id === activeZoneId;
                        const isInspected = Boolean(entry?.inspected);
                        return (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => markZoneInspected(zone.id)}
                            aria-label={`Inspect zone ${idx + 1}: ${zone.name}`}
                            aria-pressed={isActive}
                            style={{
                              left: `${zone.xPercent}%`,
                              top: `${zone.yPercent}%`,
                            }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full font-mono text-xs font-semibold flex items-center justify-center transition-transform cursor-pointer shadow-md border-2 ${
                              isActive
                                ? 'bg-[#1D4ED8] text-white border-white scale-115 z-20'
                                : isInspected
                                ? 'bg-[#0F172A] text-white border-white/90 hover:scale-105 z-10'
                                : 'bg-white text-[#0F172A] border-[#1D4ED8] hover:scale-105 z-10'
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>

                    {/* Zone selector strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">
                      {STORE_ZONES.map((zone, idx) => {
                        const entry = entries.find((e) => e.zoneId === zone.id);
                        return (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => markZoneInspected(zone.id)}
                            className={`px-3 py-2 text-left text-xs rounded-sm border transition-colors cursor-pointer ${
                              zone.id === activeZoneId
                                ? 'bg-[#EFF4FF] border-[#1D4ED8] text-[#0F172A] font-semibold'
                                : 'bg-white border-[#E2DDD3] text-[#334155] hover:border-[#0F172A]/40'
                            }`}
                          >
                            <span className="font-mono text-[#1D4ED8] mr-1.5">0{idx + 1}</span>
                            <span className="truncate">{zone.name}</span>
                            {entry?.inspected && (
                              <span className="block text-[11px] text-[#5C6677] mt-0.5 font-normal">
                                Reviewed
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Zone Inspection Notes Panel */}
                  <aside className="lg:col-span-4 bg-[#F3EFE8] border border-[#E2DDD3] rounded-sm p-6 space-y-5">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2DDD3]">
                      <span className="font-mono text-xs text-[#1D4ED8]">{activeZone.code}</span>
                      <span className="text-xs text-[#5C6677]">{activeZone.category}</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                      {activeZone.name}
                    </h3>
                    <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A] mb-1 flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                          Visual Observation
                        </p>
                        <p>{activeZone.sceneObservation}</p>
                      </div>
                      <div className="pt-3 border-t border-[#E2DDD3]">
                        <p className="text-xs font-semibold text-[#0F172A] mb-1">Field Clue</p>
                        <p>{activeZone.fieldClue}</p>
                      </div>
                      <div className="pt-3 border-t border-[#E2DDD3]">
                        <p className="text-xs font-semibold text-[#0F172A] mb-1">
                          Audit Prompt
                        </p>
                        <p className="italic text-[#334155]">{activeZone.promptQuestion}</p>
                      </div>
                    </div>
                  </aside>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-[#E2DDD3]">
                  <button
                    type="button"
                    onClick={() => goToStage(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#334155] hover:text-[#0F172A] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Mission Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStage(3)}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer"
                  >
                    Continue to Audit Checklist
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 3: AUDIT CHECKLIST */}
            {stage === 3 && (
              <div className="space-y-8">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                    Stage 03 · Record checklist observations
                  </h2>
                  <p className="text-sm text-[#5C6677] mt-1 max-w-2xl">
                    Review or customize each checkpoint below. Update issue category, compliance
                    status, severity level, field notes, and your operational recommendation.
                  </p>
                </div>

                <div className="space-y-6">
                  {entries.map((entry, idx) => (
                    <div
                      key={entry.zoneId}
                      className="bg-white border border-[#E2DDD3] rounded-sm p-6 space-y-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2DDD3]">
                        <div>
                          <span className="font-mono text-xs text-[#1D4ED8] mr-2">
                            0{idx + 1}
                          </span>
                          <span className="font-display text-lg font-semibold text-[#0F172A]">
                            {entry.zoneName}
                          </span>
                        </div>
                        <span className="text-xs text-[#5C6677]">
                          {entry.status} · Severity: {entry.severity}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label
                            htmlFor={`cat-${entry.zoneId}`}
                            className="block text-xs font-medium text-[#334155] mb-1.5"
                          >
                            Issue Category
                          </label>
                          <select
                            id={`cat-${entry.zoneId}`}
                            value={entry.category}
                            onChange={(e) =>
                              updateEntry(entry.zoneId, {
                                category: e.target.value as IssueCategory,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#E2DDD3] rounded-sm"
                          >
                            {ISSUE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`status-${entry.zoneId}`}
                            className="block text-xs font-medium text-[#334155] mb-1.5"
                          >
                            Finding Status
                          </label>
                          <select
                            id={`status-${entry.zoneId}`}
                            value={entry.status}
                            onChange={(e) =>
                              updateEntry(entry.zoneId, {
                                status: e.target.value as AuditObservationStatus,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#E2DDD3] rounded-sm"
                          >
                            <option value="Compliant">Compliant</option>
                            <option value="Needs Attention">Needs Attention</option>
                            <option value="Critical Issue">Critical Issue</option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`sev-${entry.zoneId}`}
                            className="block text-xs font-medium text-[#334155] mb-1.5"
                          >
                            Severity Level
                          </label>
                          <select
                            id={`sev-${entry.zoneId}`}
                            value={entry.severity}
                            onChange={(e) =>
                              updateEntry(entry.zoneId, {
                                severity: e.target.value as SeverityLevel,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#E2DDD3] rounded-sm"
                          >
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor={`notes-${entry.zoneId}`}
                            className="block text-xs font-medium text-[#334155] mb-1.5"
                          >
                            Recorded Observation Notes
                          </label>
                          <textarea
                            id={`notes-${entry.zoneId}`}
                            rows={2}
                            value={entry.notes}
                            onChange={(e) =>
                              updateEntry(entry.zoneId, { notes: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#E2DDD3] rounded-sm"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`rec-${entry.zoneId}`}
                            className="block text-xs font-medium text-[#334155] mb-1.5"
                          >
                            Suggested Corrective Action
                          </label>
                          <textarea
                            id={`rec-${entry.zoneId}`}
                            rows={2}
                            value={entry.recommendation}
                            onChange={(e) =>
                              updateEntry(entry.zoneId, { recommendation: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-[#FAF8F4] border border-[#E2DDD3] rounded-sm"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[#E2DDD3]">
                  <button
                    type="button"
                    onClick={() => goToStage(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#334155] hover:text-[#0F172A] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Observation
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStage(4)}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer"
                  >
                    View Live Analysis
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 4: LIVE ANALYSIS */}
            {stage === 4 && (
              <div className="space-y-10">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
                    Stage 04 · Live findings summary
                  </h2>
                  <p className="text-sm text-[#5C6677] mt-1">
                    Calculated dynamically from your checklist entries using a transparent rubric
                    (Compliant 100 · Needs Attention 65 · Critical Issue 20).
                  </p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-6 border-y border-[#E2DDD3]">
                  <div>
                    <p className="text-xs text-[#5C6677]">Simulation Rubric Score</p>
                    <p className="font-display text-4xl font-semibold text-[#0F172A] tabular-nums mt-1">
                      {analysis.readinessScore}/100
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5C6677]">Compliant Zones</p>
                    <p className="font-display text-4xl font-semibold text-[#0F172A] tabular-nums mt-1">
                      {analysis.compliantCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5C6677]">Needs Attention</p>
                    <p className="font-display text-4xl font-semibold text-[#C2410C] tabular-nums mt-1">
                      {analysis.attentionCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5C6677]">Critical Issues</p>
                    <p className="font-display text-4xl font-semibold text-[#991B1B] tabular-nums mt-1">
                      {analysis.criticalCount}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                  {/* Severity bar breakdown */}
                  <div className="lg:col-span-5 space-y-5">
                    <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                      Open Issues by Severity
                    </h3>
                    {(['High', 'Medium', 'Low'] as SeverityLevel[]).map((sev) => {
                      const count = analysis.severityCounts[sev];
                      const maxVal = Math.max(1, analysis.priorityFindings.length);
                      const pct = Math.round((count / maxVal) * 100);
                      const barColor =
                        sev === 'High'
                          ? '#991B1B'
                          : sev === 'Medium'
                          ? '#C2410C'
                          : '#1D4ED8';
                      return (
                        <div key={sev} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-medium">
                            <span className="text-[#0F172A]">{sev} Severity</span>
                            <span className="font-mono text-[#5C6677] tabular-nums">
                              {count} item(s)
                            </span>
                          </div>
                          <div className="h-2.5 bg-[#F3EFE8] rounded-sm overflow-hidden">
                            <div
                              style={{ width: `${pct}%`, backgroundColor: barColor }}
                              className="h-full transition-all duration-300"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Prioritized Findings Table */}
                  <div className="lg:col-span-7 space-y-4">
                    <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                      Prioritized Follow-Up List
                    </h3>
                    {analysis.priorityFindings.length === 0 ? (
                      <p className="text-sm text-[#334155] bg-[#F3EFE8] p-5 rounded-sm">
                        Every zone was rated Compliant in your checklist. No open issues flagged.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E2DDD3] border-y border-[#E2DDD3]">
                        {analysis.priorityFindings.map((item) => (
                          <div key={item.zoneId} className="py-4 space-y-1.5">
                            <div className="flex items-baseline justify-between gap-4">
                              <span className="font-semibold text-sm text-[#0F172A]">
                                {item.zoneName}
                              </span>
                              <span className="text-xs font-medium text-[#C2410C] whitespace-nowrap">
                                {item.severity} · {item.status}
                              </span>
                            </div>
                            <p className="text-xs text-[#5C6677]">{item.category}</p>
                            <p className="text-sm text-[#334155]">{item.recommendation}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[#E2DDD3]">
                  <button
                    type="button"
                    onClick={() => setStage(3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#334155] hover:text-[#0F172A] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Edit Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage(5)}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer"
                  >
                    Proceed to Report Export
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 5: PDF REPORT GENERATION */}
            {stage === 5 && (
              <div className="space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#E2DDD3]">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#1D4ED8]">
                      Stage 05 · Report Ready
                    </p>
                    <h2 className="font-display text-3xl font-semibold text-[#0F172A]">
                      Export your Mystery Audit PDF report.
                    </h2>
                    <p className="text-sm text-[#334155] max-w-xl">
                      Generates a formatted A4 PDF directly in your browser including mission
                      summary, checklist records, severities, recommendations, and an explicit
                      simulation disclaimer.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm cursor-pointer shrink-0 self-start md:self-auto"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download PDF Report
                  </button>
                </div>

                {downloadConfirm && (
                  <p
                    role="status"
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#1D4ED8] bg-[#EFF4FF] px-4 py-2.5 rounded-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    {downloadConfirm}
                  </p>
                )}

                {/* On-screen Report Preview */}
                <article className="bg-white border border-[#E2DDD3] rounded-sm p-6 sm:p-10 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-5 border-b border-[#E2DDD3]">
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                        {MISSION_BRIEF.storeName}
                      </h3>
                      <p className="text-xs text-[#5C6677] mt-1">
                        Observer: {auditorName.trim() || 'Simulation Observer'} · Ref{' '}
                        {MISSION_BRIEF.code}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                      Score: {analysis.readinessScore}/100
                    </span>
                  </div>

                  <div className="divide-y divide-[#E2DDD3]">
                    {entries.map((e, i) => (
                      <div key={e.zoneId} className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 text-sm">
                        <div className="md:col-span-4">
                          <p className="font-semibold text-[#0F172A]">
                            0{i + 1}. {e.zoneName}
                          </p>
                          <p className="text-xs text-[#5C6677] mt-0.5">
                            {e.category} · {e.status} ({e.severity})
                          </p>
                        </div>
                        <div className="md:col-span-8 space-y-1">
                          <p className="text-[#334155]">{e.notes}</p>
                          <p className="text-xs text-[#1D4ED8]">Action: {e.recommendation}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>

                <div className="flex items-center justify-between pt-4 border-t border-[#E2DDD3]">
                  <button
                    type="button"
                    onClick={() => setStage(4)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#334155] hover:text-[#0F172A] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Back to Analysis
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] border border-[#0F172A]/25 hover:border-[#0F172A] rounded-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Run simulation again
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
