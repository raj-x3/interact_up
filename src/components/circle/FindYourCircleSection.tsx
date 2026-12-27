import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  Info,
  LayoutGrid,
  Layers,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import { KineticHeading } from '../editorial/KineticHeading';
import { SafeImage } from '../SafeImage';
import {
  ALL_CIRCLE_CARDS,
  CIRCLE_AUDIENCE_OPTIONS,
  CIRCLE_GOAL_OPTIONS,
  INITIAL_CIRCLE_STATE,
  buildMatchReason,
  loadCircleState,
  rankCircleCards,
  recordCircleDecision,
  saveCircleState,
  toggleSavedCircleCard,
  undoCircleDecision,
  type CircleAudienceId,
  type CircleCardData,
  type CircleDecisionType,
  type CircleGoalId,
  type CircleSessionState,
} from './circleLogic';

interface FindYourCircleSectionProps {
  isActive: boolean;
}

const SWIPE_THRESHOLD = 95;

/**
 * FIND YOUR CIRCLE — Discover. Swipe. Connect.
 * Curated editorial swipe deck (plus full list-view & keyboard alternatives)
 * built strictly from InteractUp's 13 verified initiatives.
 */
export function FindYourCircleSection({ isActive }: FindYourCircleSectionProps) {
  const [state, setState] = useState<CircleSessionState>(() => loadCircleState());
  const [viewMode, setViewMode] = useState<'deck' | 'list'>('deck');
  const [detailCard, setDetailCard] = useState<CircleCardData | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitingDir, setExitingDir] = useState<CircleDecisionType | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const commitTimerRef = useRef<number | null>(null);

  const clearCommitTimer = useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearCommitTimer, [clearCommitTimer]);

  useEffect(() => {
    saveCircleState(state);
  }, [state]);

  const deck = useMemo(
    () => rankCircleCards(ALL_CIRCLE_CARDS, state.audience, state.goals),
    [state.audience, state.goals]
  );

  const currentCard = deck[state.currentIndex] ?? null;
  const nextCard = deck[state.currentIndex + 1] ?? null;

  const commitDecision = useCallback(
    (cardId: string, decision: CircleDecisionType) => {
      if (exitingDir) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || viewMode === 'list') {
        setState((prev) => recordCircleDecision(prev, cardId, decision, deck.length));
        setDragX(0);
        return;
      }
      clearCommitTimer();
      setExitingDir(decision);
      setDragX(decision === 'interested' ? 380 : -380);
      commitTimerRef.current = window.setTimeout(() => {
        commitTimerRef.current = null;
        setState((prev) => recordCircleDecision(prev, cardId, decision, deck.length));
        setExitingDir(null);
        setDragX(0);
      }, 240);
    },
    [clearCommitTimer, deck.length, exitingDir, viewMode]
  );

  const toggleListInterested = useCallback((cardId: string) => {
    setState((prev) => {
      const exists = prev.interestedIds.includes(cardId);
      const interestedIds = exists
        ? prev.interestedIds.filter((id) => id !== cardId)
        : [...prev.interestedIds, cardId];
      const passedIds = exists
        ? prev.passedIds
        : prev.passedIds.filter((id) => id !== cardId);
      return { ...prev, interestedIds, passedIds };
    });
  }, []);

  const handleUndo = useCallback(() => {
    clearCommitTimer();
    setExitingDir(null);
    setDragX(0);
    setState((prev) => undoCircleDecision(prev));
  }, [clearCommitTimer]);

  // Close in-place details modal on Escape
  useEffect(() => {
    if (!detailCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setDetailCard(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailCard]);

  // Keyboard support while inside active deck view
  useEffect(() => {
    if (state.stage !== 'deck' || viewMode !== 'deck' || detailCard || !currentCard) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Leave browser shortcuts, held keys and form fields alone.
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      // Only act while the deck is the active section or holds focus.
      if (!isActive && !target?.closest('[data-active]')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        commitDecision(currentCard.id, 'interested');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        commitDecision(currentCard.id, 'passed');
      } else if (e.key.toLowerCase() === 'z' && state.history.length > 0) {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setState((prev) => toggleSavedCircleCard(prev, currentCard.id));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.stage, state.history.length, viewMode, detailCard, currentCard, commitDecision, handleUndo, isActive]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (exitingDir || !currentCard) return;
    if ((e.target as HTMLElement).closest('button, a')) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, active: true };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current.active) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    // Allow natural vertical page scrolling if gesture is predominantly vertical
    if (Math.abs(dy) > Math.abs(dx) * 1.4 && Math.abs(dx) < 16) {
      return;
    }
    setDragX(Math.max(-280, Math.min(280, dx)));
  };

  const onPointerUp = () => {
    if (!pointerStartRef.current.active) return;
    pointerStartRef.current.active = false;
    setIsDragging(false);
    if (!currentCard) {
      setDragX(0);
      return;
    }
    if (dragX >= SWIPE_THRESHOLD) {
      commitDecision(currentCard.id, 'interested');
    } else if (dragX <= -SWIPE_THRESHOLD) {
      commitDecision(currentCard.id, 'passed');
    } else {
      setDragX(0);
    }
  };

  // The browser cancels a touch when it takes over for scrolling: never decide then.
  const onPointerCancel = () => {
    pointerStartRef.current.active = false;
    setIsDragging(false);
    setDragX(0);
  };

  const toggleGoal = (goalId: CircleGoalId) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.includes(goalId)
        ? prev.goals.filter((g) => g !== goalId)
        : [...prev.goals, goalId],
    }));
  };

  const setAudience = (aud: CircleAudienceId) => {
    setState((prev) => ({ ...prev, audience: prev.audience === aud ? null : aud }));
  };

  const restartDiscovery = () => {
    clearCommitTimer();
    setExitingDir(null);
    setDetailCard(null);
    setDragX(0);
    setState((prev) => ({
      ...prev,
      stage: 'deck',
      currentIndex: 0,
      interestedIds: [],
      passedIds: [],
      history: [],
    }));
  };

  const clearAllSelections = () => {
    clearCommitTimer();
    setExitingDir(null);
    setDetailCard(null);
    setDragX(0);
    setState(INITIAL_CIRCLE_STATE);
  };

  const interestedCards = useMemo(
    () => deck.filter((c) => state.interestedIds.includes(c.id)),
    [deck, state.interestedIds]
  );
  const savedCards = useMemo(
    () => deck.filter((c) => state.savedIds.includes(c.id)),
    [deck, state.savedIds]
  );
  const passedCards = useMemo(
    () => deck.filter((c) => state.passedIds.includes(c.id)),
    [deck, state.passedIds]
  );

  // Dynamic miniature connected community map plotting selected Interested cards
  const miniNodes = deck.slice(0, 13).map((card, i) => {
    const angle = (i / 13) * Math.PI * 2 - Math.PI / 2;
    const rx = 86;
    const ry = 66;
    return {
      id: card.id,
      x: 120 + Math.cos(angle) * rx,
      y: 90 + Math.sin(angle) * ry,
      selected: state.interestedIds.includes(card.id),
      saved: state.savedIds.includes(card.id),
      current: currentCard?.id === card.id,
    };
  });
  const selectedNodes = miniNodes.filter((n) => n.selected);

  const dragRatio = Math.max(-1, Math.min(1, dragX / SWIPE_THRESHOLD));

  return (
    <section
      id="section-circle"
      data-active={isActive ? 'true' : 'false'}
      className="relative scroll-mt-16 bg-[#FAF8F4] py-20 lg:py-28 hairline-b"
    >
      <div className="editorial-container relative z-[12] space-y-10">
        {/* Section header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#1D4ED8] flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full transition-transform duration-300 ${
                  isActive ? 'bg-[#1D4ED8] scale-125' : 'bg-[#1D4ED8]/45'
                }`}
              />
              <span>Discovery Lounge · Gate 07 · Find Your Circle</span>
            </p>
            <KineticHeading
              text="Your people are out there."
              triggered={isActive}
              className="font-display text-3xl sm:text-4xl lg:text-[2.9rem] font-semibold leading-[1.04] tracking-[-0.03em] text-[#0B162C]"
            />
          </div>
          <div className="lg:col-span-5 lg:text-right space-y-2">
            <p className="text-sm sm:text-[0.95rem] text-[#334155] leading-relaxed lg:ml-auto lg:max-w-sm">
              Discover communities, initiatives and opportunities that match what you want to become.
            </p>
            <div className="flex flex-wrap lg:justify-end gap-4 text-xs">
              <button
                type="button"
                data-testid="circle-view-toggle"
                onClick={() => {
                  setViewMode((m) => (m === 'deck' ? 'list' : 'deck'));
                  if (state.stage === 'intro') setState((prev) => ({ ...prev, stage: 'deck' }));
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
              >
                {viewMode === 'deck' ? (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>View as list</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Swipe deck</span>
                  </>
                )}
              </button>
              {state.stage !== 'intro' && (
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, stage: 'results' }))}
                  className="font-medium text-[#5C6677] hover:text-[#0B162C] cursor-pointer"
                >
                  Shortlist ({state.interestedIds.length})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* STAGE 1: INTRO */}
        {state.stage === 'intro' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[#E2DDD3] pt-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="font-[family-name:var(--font-serif-editorial)] italic text-lg text-[#5C6677]">
                Discover. Swipe. Connect. — Built from 13 verified InteractUp rooms.
              </p>
              <p className="text-base text-[#334155] leading-relaxed max-w-xl">
                Swipe right on initiatives that excite you, save options for later, or browse the
                accessible list view. Selections build a miniature map of your circle and stay saved
                privately in this browser.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  data-testid="find-circle-start"
                  onClick={() => setState((prev) => ({ ...prev, stage: 'preferences' }))}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors cursor-pointer"
                >
                  Find My Circle
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, stage: 'deck' }))}
                  className="text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 cursor-pointer"
                >
                  Skip straight to cards
                </button>
              </div>
              <p className="text-[11px] text-[#5C6677]">
                Note: This helps you shortlist real InteractUp initiatives. It does not register you
                or match private member profiles.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#F3EFE8] border border-[#E2DDD3] p-6">
              <svg viewBox="0 0 240 180" className="w-full max-w-[260px] h-auto" fill="none" aria-hidden="true">
                {miniNodes.map((n, i) => (
                  <line
                    key={`intro-line-${n.id}`}
                    x1="120"
                    y1="90"
                    x2={n.x}
                    y2={n.y}
                    stroke={i % 3 === 0 ? 'rgba(29,78,216,0.28)' : 'rgba(11,22,44,0.1)'}
                    strokeWidth="1"
                  />
                ))}
                <circle cx="120" cy="90" r="14" fill="#0B162C" />
                <text x="120" y="93" textAnchor="middle" fill="#FAF8F4" fontSize="8" fontFamily="IBM Plex Mono, monospace">
                  YOU
                </text>
                {miniNodes.map((n) => (
                  <circle
                    key={`intro-dot-${n.id}`}
                    cx={n.x}
                    cy={n.y}
                    r="4"
                    fill="#FAF8F4"
                    stroke="#1D4ED8"
                    strokeWidth="1.25"
                  />
                ))}
              </svg>
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#5C6677] mt-2">
                {ALL_CIRCLE_CARDS.length} Verified Initiatives Ready
              </p>
            </div>
          </div>
        )}

        {/* STAGE 2: OPTIONAL PREFERENCES */}
        {state.stage === 'preferences' && (
          <div className="border-t border-[#E2DDD3] pt-10 space-y-8 max-w-3xl">
            <div className="space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#5C6677]">
                Optional · Question 1 of 2
              </p>
              <h3 className="font-display text-xl font-semibold text-[#0B162C]">
                What describes you?
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {CIRCLE_AUDIENCE_OPTIONS.map((opt) => {
                  const active = state.audience === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAudience(opt.id)}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B162C] text-white border-[#0B162C]'
                          : 'bg-transparent text-[#334155] border-[#CFC8BB] hover:border-[#0B162C]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#5C6677]">
                Optional · Question 2 of 2
              </p>
              <h3 className="font-display text-xl font-semibold text-[#0B162C]">
                What do you want to explore?
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {CIRCLE_GOAL_OPTIONS.map((opt) => {
                  const active = state.goals.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleGoal(opt.id)}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-transparent text-[#334155] border-[#CFC8BB] hover:border-[#1D4ED8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, stage: 'deck', currentIndex: 0 }))}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors cursor-pointer"
              >
                Start Discovery Deck
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    audience: null,
                    goals: [],
                    stage: 'deck',
                    currentIndex: 0,
                  }))
                }
                className="text-xs font-medium text-[#5C6677] hover:text-[#0B162C] underline underline-offset-4 cursor-pointer"
              >
                Skip preferences
              </button>
            </div>
          </div>
        )}

        {/* STAGE 3: INTERACTIVE SWIPE DECK OR LIST ALTERNATIVE */}
        {state.stage === 'deck' && viewMode === 'deck' && currentCard && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[#E2DDD3] pt-10 items-start">
            <div className="lg:col-span-7 flex flex-col items-center space-y-6">
              {/* Progress indicator */}
              <div className="w-full max-w-[440px] flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em] text-[#5C6677]">
                <span data-testid="circle-progress">
                  {String(state.currentIndex + 1).padStart(2, '0')} /{' '}
                  {String(deck.length).padStart(2, '0')} Discovered
                </span>
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, stage: 'results' }))}
                  className="hover:text-[#0B162C] underline underline-offset-4 cursor-pointer"
                >
                  Finish early
                </button>
              </div>

              {/* Card Stack */}
              <div className="relative w-full max-w-[440px] min-h-[470px] sm:min-h-[490px] select-none">
                {/* Underlying next card preview */}
                {nextCard && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[#F3EFE8] border border-[#D8D1C4] p-5 flex flex-col justify-end transition-transform duration-300"
                    style={{
                      transform: `scale(${(0.955 + Math.abs(dragRatio) * 0.03).toFixed(3)}) translateY(12px)`,
                    }}
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C6677]">
                      Up next · {nextCard.categoryLabel}
                    </p>
                    <p className="font-display text-lg font-semibold text-[#0B162C] truncate">
                      {nextCard.name}
                    </p>
                  </div>
                )}

                {/* Active Draggable Poster Card */}
                <div
                  role="region"
                  aria-label={`Initiative card: ${currentCard.name}`}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                  data-testid="circle-active-card"
                  style={{
                    transform: `translate3d(${dragX}px, 0, 0) rotate(${(dragX * 0.028).toFixed(2)}deg)`,
                    transition: isDragging
                      ? 'none'
                      : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                    touchAction: 'pan-y',
                  }}
                  className="relative z-10 bg-white border border-[#D8D1C4] shadow-md overflow-hidden cursor-grab active:cursor-grabbing flex flex-col"
                >
                  {/* Directional Swipe Stamps */}
                  {dragRatio > 0.15 && (
                    <span
                      style={{ opacity: Math.min(1, dragRatio) }}
                      className="pointer-events-none absolute top-4 left-4 z-20 px-2.5 py-1 border-2 border-[#1D4ED8] bg-white/95 font-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#1D4ED8]"
                    >
                      Interested
                    </span>
                  )}
                  {dragRatio < -0.15 && (
                    <span
                      style={{ opacity: Math.min(1, Math.abs(dragRatio)) }}
                      className="pointer-events-none absolute top-4 right-4 z-20 px-2.5 py-1 border-2 border-[#5C6677] bg-white/95 font-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#5C6677]"
                    >
                      Pass
                    </span>
                  )}

                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#F3EFE8]">
                    <SafeImage
                      src={currentCard.image}
                      alt={currentCard.imageAlt}
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  </div>

                  <div className="p-5 sm:p-6 space-y-3 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1D4ED8]">
                        {currentCard.categoryLabel}
                      </span>
                      <span className="font-mono text-[10px] text-[#5C6677]">
                        {currentCard.availabilityStatus}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B162C]">
                      {currentCard.name}
                    </h3>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {currentCard.description}
                    </p>
                    <p className="text-xs text-[#5C6677] border-t border-[#E2DDD3] pt-2.5">
                      <strong className="font-semibold text-[#0B162C]">What you do:</strong>{' '}
                      {currentCard.whatYouDo}
                    </p>
                    <p className="text-[11px] text-[#5C6677]">
                      {currentCard.audience.join(' · ')} — {currentCard.eligibility}
                    </p>
                  </div>
                </div>
              </div>

              {/* Explicit Accessible Action Controls (Never gesture-only!) */}
              <div className="w-full max-w-[440px] flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="circle-btn-pass"
                  onClick={() => commitDecision(currentCard.id, 'passed')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#334155] border border-[#CFC8BB] bg-white hover:border-[#0B162C] cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Pass</span>
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={state.history.length === 0}
                  aria-label="Undo last decision"
                  title="Undo (Z)"
                  className="p-3 border border-[#CFC8BB] bg-white text-[#334155] hover:border-[#0B162C] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setState((prev) => toggleSavedCircleCard(prev, currentCard.id))}
                  aria-label={
                    state.savedIds.includes(currentCard.id) ? 'Remove bookmark' : 'Save for later'
                  }
                  title="Save (S)"
                  className={`p-3 border cursor-pointer transition-colors ${
                    state.savedIds.includes(currentCard.id)
                      ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8]'
                      : 'border-[#CFC8BB] bg-white text-[#334155] hover:border-[#1D4ED8]'
                  }`}
                >
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCard(currentCard)}
                  aria-label={`View details for ${currentCard.name}`}
                  className="p-3 border border-[#CFC8BB] bg-white text-[#334155] hover:border-[#0B162C] cursor-pointer"
                >
                  <Info className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="circle-btn-interested"
                  onClick={() => commitDecision(currentCard.id, 'interested')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-white bg-[#1D4ED8] hover:bg-[#1E40AF] cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Interested</span>
                </button>
              </div>
              <p className="font-mono text-[10px] text-[#5C6677] text-center">
                Drag card or use Arrow Left / Right · Z to Undo · S to Save
              </p>
            </div>

            {/* Live Connected Circle Map */}
            <div className="lg:col-span-5 bg-[#F3EFE8] border border-[#E2DDD3] p-6 space-y-5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#1D4ED8]">
                  Your Live Circle Map
                </p>
                <span className="font-mono text-[11px] text-[#0B162C]">
                  {state.interestedIds.length} interested · {state.savedIds.length} saved
                </span>
              </div>
              <svg
                viewBox="0 0 240 180"
                className="w-full h-auto"
                role="img"
                aria-label={`${state.interestedIds.length} initiatives connected in your circle`}
                fill="none"
              >
                {/* Interconnect selected nodes to center & neighbors */}
                {selectedNodes.map((n, i) => (
                  <g key={`link-${n.id}`}>
                    <line
                      x1="120"
                      y1="90"
                      x2={n.x}
                      y2={n.y}
                      stroke="#1D4ED8"
                      strokeWidth="1.4"
                      strokeOpacity="0.65"
                    />
                    {i > 0 && (
                      <line
                        x1={selectedNodes[i - 1].x}
                        y1={selectedNodes[i - 1].y}
                        x2={n.x}
                        y2={n.y}
                        stroke="#1D4ED8"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                        strokeOpacity="0.4"
                      />
                    )}
                  </g>
                ))}
                <circle cx="120" cy="90" r="15" fill="#0B162C" />
                <text x="120" y="93" textAnchor="middle" fill="#FAF8F4" fontSize="8" fontFamily="IBM Plex Mono, monospace">
                  YOU
                </text>
                {miniNodes.map((n) => (
                  <circle
                    key={`node-${n.id}`}
                    cx={n.x}
                    cy={n.y}
                    r={n.selected ? 5.5 : n.current ? 5 : 3.2}
                    fill={n.selected ? '#1D4ED8' : n.saved ? '#C2410C' : '#FAF8F4'}
                    stroke={n.current ? '#0B162C' : n.selected ? '#1D4ED8' : 'rgba(11,22,44,0.28)'}
                    strokeWidth={n.current ? 2 : 1.2}
                  />
                ))}
              </svg>
              <p className="text-xs text-[#334155] leading-relaxed">
                {buildMatchReason(currentCard, state.audience, state.goals)}
              </p>
              <div className="border-t border-[#D8D1C4] pt-4 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, stage: 'preferences' }))}
                  className="text-[#5C6677] hover:text-[#0B162C] cursor-pointer"
                >
                  Edit preferences
                </button>
                <button
                  type="button"
                  onClick={restartDiscovery}
                  className="inline-flex items-center gap-1 text-[#5C6677] hover:text-[#0B162C] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Restart
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ACCESSIBLE LIST-VIEW ALTERNATIVE */}
        {state.stage === 'deck' && viewMode === 'list' && (
          <div className="border-t border-[#E2DDD3] divide-y divide-[#E2DDD3]">
            {deck.map((card) => {
              const isInt = state.interestedIds.includes(card.id);
              const isSaved = state.savedIds.includes(card.id);
              return (
                <div
                  key={card.id}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                >
                  <div className="md:col-span-5 space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#1D4ED8]">
                      {card.categoryLabel}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#0B162C]">{card.name}</h3>
                    <p className="text-xs text-[#5C6677]">
                      {buildMatchReason(card, state.audience, state.goals)}
                    </p>
                  </div>
                  <p className="md:col-span-4 text-sm text-[#334155]">{card.description}</p>
                  <div className="md:col-span-3 flex flex-wrap md:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailCard(card)}
                      aria-label={`View details for ${card.name}`}
                      className="px-2.5 py-1.5 text-xs border border-[#CFC8BB] text-[#5C6677] hover:border-[#0B162C] hover:text-[#0B162C] cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setState((prev) => toggleSavedCircleCard(prev, card.id))}
                      className={`px-3 py-1.5 text-xs border cursor-pointer ${
                        isSaved
                          ? 'border-[#1D4ED8] text-[#1D4ED8] bg-[#1D4ED8]/5'
                          : 'border-[#CFC8BB] text-[#5C6677]'
                      }`}
                    >
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleListInterested(card.id)}
                      className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        isInt
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-[#0B162C] text-white hover:bg-[#1D4ED8]'
                      }`}
                    >
                      {isInt ? 'Interested ✓' : 'Interested'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* STAGE 4: FINAL SHORTLIST RESULTS */}
        {state.stage === 'results' && (
          <div className="border-t border-[#E2DDD3] pt-10 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#1D4ED8]">
                  Discovery Complete · {interestedCards.length} Interested · {savedCards.length} Saved
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#0B162C]">
                  Your circle is taking shape.
                </h3>
                <p className="text-sm text-[#334155] max-w-xl">
                  Selecting Interested builds your personal shortlist in this browser—it does not
                  register you automatically. Use the verified links below to join or learn more.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={restartDiscovery}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0B162C] text-[#0B162C] hover:bg-[#0B162C] hover:text-white cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restart deck
                </button>
                <button
                  type="button"
                  onClick={clearAllSelections}
                  className="text-[#5C6677] hover:text-[#0B162C] underline underline-offset-4 cursor-pointer"
                >
                  Clear saved data
                </button>
              </div>
            </div>

            {interestedCards.length === 0 && savedCards.length === 0 ? (
              <p className="text-sm text-[#5C6677] py-6 border-t border-[#E2DDD3]">
                You haven&apos;t shortlisted any initiatives yet. Restart the deck or switch to List
                View to bookmark rooms you want to explore.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from(new Map([...interestedCards, ...savedCards].map((c) => [c.id, c])).values()).map(
                  (card) => (
                    <div
                      key={card.id}
                      className="bg-white border border-[#D8D1C4] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                          <span className="text-[#1D4ED8]">
                            {state.interestedIds.includes(card.id) ? 'Interested' : 'Saved'}
                          </span>
                          <span className="text-[#5C6677]">{card.categoryLabel}</span>
                        </div>
                        <h4 className="font-display text-lg font-semibold text-[#0B162C]">
                          {card.name}
                        </h4>
                        <p className="text-xs text-[#334155] leading-relaxed">
                          {buildMatchReason(card, state.audience, state.goals)}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#E2DDD3]">
                        {card.internalRoute ? (
                          <Link
                            to={card.internalRoute}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                          >
                            {card.ctaLabel}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        ) : (
                          <a
                            href={card.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                          >
                            {card.ctaLabel}
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {passedCards.length > 0 && (
              <p className="text-xs text-[#5C6677]">
                Passed ({passedCards.length}): {passedCards.map((c) => c.name).join(', ')}. Restart
                anytime to revisit them.
              </p>
            )}
          </div>
        )}
      </div>

      {/* In-Place Details Drawer (never loses current deck position!) */}
      {detailCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${detailCard.name}`}
          className="fixed inset-0 z-50 bg-[#0B162C]/55 flex items-center justify-center p-4"
          onClick={() => setDetailCard(null)}
        >
          <div
            className="bg-[#FAF8F4] border border-[#0B162C]/20 max-w-lg w-full max-h-[85svh] overflow-y-auto p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1D4ED8]">
                  {detailCard.categoryLabel} · {detailCard.kicker}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#0B162C] mt-1">
                  {detailCard.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailCard(null)}
                aria-label="Close initiative details"
                className="p-1 text-[#5C6677] hover:text-[#0B162C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#334155] leading-relaxed">{detailCard.description}</p>
            <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
              {detailCard.benefits.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <div className="border-t border-[#E2DDD3] pt-3 text-xs text-[#5C6677] space-y-1">
              <p>Format: {detailCard.format}</p>
              <p>Access: {detailCard.eligibility}</p>
              <p>Suitable for: {detailCard.audience.join(', ')}</p>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              {detailCard.internalRoute ? (
                <Link
                  to={detailCard.internalRoute}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8]"
                >
                  {detailCard.ctaLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <a
                  href={detailCard.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8]"
                >
                  {detailCard.ctaLabel}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setDetailCard(null)}
                className="text-xs font-medium text-[#5C6677] hover:text-[#0B162C] cursor-pointer"
              >
                Back to deck
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
