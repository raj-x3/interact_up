import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateImmersionEstimate,
  computeAuditAnalysis,
  filterInitiatives,
  filterOpportunities,
  formatINR,
  validateEnquiryForm,
} from './logic';
import { INITIATIVES } from '../data/initiatives';
import { OPPORTUNITIES } from '../data/opportunities';
import { type AuditEntry } from '../data/fieldLab';
import * as THREE from 'three';
import {
  PLANE_DEFINITIONS,
  PLANE_SEQUENCE_DURATION,
  SEQUENTIAL_POSTER_PLANES,
  TOTAL_SEQUENCE_DURATION,
  buildFlightCurves,
  computeMobilePosterScrollProgress,
  computePlaneConnections,
  computeScrollSequenceProgress,
  computeSequentialPlaneStage,
  samplePlanePose,
} from '../components/paperPlanes/flightPaths';
import {
  JOURNEY_DESTINATIONS,
  ROUTE_DESTINATIONS,
  applySubtleDestinationPacing,
  buildCatmullRomSvgPath,
  computeCurvatureBank,
  computeFlightState,
  computeRouteMasterProgress,
  getNextDestination,
  interpolateDepthAtProgress,
  projectScreenToWorld,
} from '../components/flight/journeyMath';
import {
  ALL_CIRCLE_CARDS,
  INITIAL_CIRCLE_STATE,
  buildMatchReason,
  rankCircleCards,
  recordCircleDecision,
  toggleSavedCircleCard,
  undoCircleDecision,
  type CircleSessionState,
} from '../components/circle/circleLogic';
import { SEQUENTIAL_POSTER_DEFS } from '../data/sequentialPosters';
import { generateTornEdgePath } from '../components/posters/tornPaths';

test('filterInitiatives returns all 13 verified initiatives for all + empty query', () => {
  const res = filterInitiatives(INITIATIVES, 'all', '');
  assert.equal(res.length, 13);
});

test('filterInitiatives filters by category and search term accurately', () => {
  const comm = filterInitiatives(INITIATIVES, 'communication', '');
  assert.ok(comm.length >= 3);
  assert.ok(comm.every((i) => i.category === 'communication'));

  const searched = filterInitiatives(INITIATIVES, 'all', 'valuations');
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'mind-nutrients');
});

test('filterOpportunities handles audience, type, mode, status, and savedOnly', () => {
  const live = filterOpportunities(OPPORTUNITIES, {
    type: 'Live Project',
    audience: 'all',
    category: 'all',
    mode: 'all',
    status: 'all',
    query: '',
    savedOnly: false,
    savedIds: [],
  });
  assert.ok(live.length >= 3);
  assert.ok(live.every((o) => o.type === 'Live Project'));

  const savedOnly = filterOpportunities(OPPORTUNITIES, {
    type: 'all',
    audience: 'all',
    category: 'all',
    mode: 'all',
    status: 'all',
    query: '',
    savedOnly: true,
    savedIds: ['opp-speaker-booth', 'opp-mystery-audit'],
  });
  assert.equal(savedOnly.length, 2);
});

test('calculateImmersionEstimate uses verified ₹3,000/student/day and clamps bounds', () => {
  const base = calculateImmersionEstimate(20, 2);
  assert.equal(base.perStudent, 6000);
  assert.equal(base.totalCohort, 120000);

  const clampedLow = calculateImmersionEstimate(5, 1);
  assert.equal(clampedLow.cohortSize, 20);
  assert.equal(clampedLow.durationDays, 2);

  const large = calculateImmersionEstimate(40, 4);
  assert.equal(large.perStudent, 12000);
  assert.equal(large.totalCohort, 480000);
});

test('formatINR formats Indian currency grouping properly', () => {
  assert.equal(formatINR(120000), '₹1,20,000');
  assert.equal(formatINR(6000), '₹6,000');
});

test('computeAuditAnalysis summarizes severities, rubric score, and priority ordering', () => {
  const entries: AuditEntry[] = [
    {
      zoneId: 'z1',
      zoneName: 'Entrance',
      category: 'Greeting & Hospitality',
      status: 'Compliant',
      severity: 'Low',
      notes: 'Clean entrance.',
      recommendation: 'Keep up standard.',
      inspected: true,
    },
    {
      zoneId: 'z2',
      zoneName: 'Pastry Case',
      category: 'Billing & Compliance',
      status: 'Critical Issue',
      severity: 'High',
      notes: 'Missing allergen cards.',
      recommendation: 'Add tags immediately.',
      inspected: true,
    },
    {
      zoneId: 'z3',
      zoneName: 'Signage',
      category: 'Wayfinding & Signage',
      status: 'Needs Attention',
      severity: 'Medium',
      notes: 'Missing WC arrow.',
      recommendation: 'Add directional arrow.',
      inspected: true,
    },
  ];
  const summary = computeAuditAnalysis(entries);
  assert.equal(summary.totalZones, 3);
  assert.equal(summary.compliantCount, 1);
  assert.equal(summary.attentionCount, 1);
  assert.equal(summary.criticalCount, 1);
  assert.equal(summary.severityCounts.High, 1);
  assert.equal(summary.severityCounts.Medium, 1);
  assert.equal(summary.readinessScore, Math.round((100 + 20 + 65) / 3));
  assert.equal(summary.priorityFindings[0].zoneId, 'z2');
});

test('validateEnquiryForm flags invalid inputs and accepts valid submissions', () => {
  const invalid = validateEnquiryForm({
    organization: '',
    contactName: 'A',
    email: 'not-an-email',
    phone: '123',
    details: 'Too short',
  });
  assert.ok(invalid.organization);
  assert.ok(invalid.contactName);
  assert.ok(invalid.email);
  assert.ok(invalid.phone);
  assert.ok(invalid.details);

  const valid = validateEnquiryForm({
    organization: 'National Institute of Design',
    contactName: 'Priya Verma',
    email: 'priya@example.edu',
    phone: '9876543210',
    details: 'Interested in hosting a 3-day immersion cohort for 40 students.',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('buildFlightCurves filters properly for mobile and covers both depth layers', () => {
  const desktop = buildFlightCurves(false);
  const mobile = buildFlightCurves(true);
  assert.equal(desktop.length, PLANE_DEFINITIONS.length);
  assert.equal(desktop.length, 8);
  assert.ok(mobile.length >= 5 && mobile.length < desktop.length);
  assert.ok(desktop.some((f) => f.def.layer === 'back'));
  assert.ok(desktop.some((f) => f.def.layer === 'front'));
});

test('samplePlanePose loops continuously with valid unit forward tangent and finite bank', () => {
  const curves = buildFlightCurves(false);
  const posA = new THREE.Vector3();
  const tanA = new THREE.Vector3();
  const posB = new THREE.Vector3();
  const tanB = new THREE.Vector3();

  for (const flight of curves) {
    const bank0 = samplePlanePose(flight, 0, 0, 0, posA, tanA);
    const bank1 = samplePlanePose(flight, 1, 0, 0, posB, tanB);
    assert.ok(posA.distanceTo(posB) < 0.001, `Loop seam jump on ${flight.def.id}`);
    assert.ok(Math.abs(tanA.length() - 1) < 0.01);
    assert.ok(Number.isFinite(bank0) && Number.isFinite(bank1));
  }
});

test('computePlaneConnections detects close intersections and ignores distant planes', () => {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(2.5, 0, 0),
    new THREE.Vector3(12, 0, 0),
  ];
  const links = computePlaneConnections(pts, 5);
  assert.equal(links.length, 1);
  assert.equal(links[0].a, 0);
  assert.equal(links[0].b, 1);
  assert.ok(Math.abs(links[0].strength - 0.5) < 0.01);
});

test('generateTornEdgePath produces deterministic valid CSS polygon strings', () => {
  const p1 = generateTornEdgePath(101, { amplitude: 2.2, segments: 10 });
  const p2 = generateTornEdgePath(101, { amplitude: 2.2, segments: 10 });
  const p3 = generateTornEdgePath(202, { amplitude: 2.2, segments: 10 });
  assert.equal(p1, p2);
  assert.notEqual(p1, p3);
  assert.ok(p1.startsWith('polygon(') && p1.endsWith(')'));
});

test('SEQUENTIAL_POSTER_PLANES maps 5 real hero planes 1:1 to 5 individual posters on desktop and mobile', () => {
  assert.equal(SEQUENTIAL_POSTER_PLANES.length, 5);
  assert.equal(SEQUENTIAL_POSTER_DEFS.length, 5);
  const mobile = buildFlightCurves(true);
  for (let i = 0; i < 5; i++) {
    assert.equal(SEQUENTIAL_POSTER_PLANES[i].posterId, SEQUENTIAL_POSTER_DEFS[i].id);
    assert.ok(mobile.some((f) => f.def.id === SEQUENTIAL_POSTER_PLANES[i].planeId));
  }
  assert.ok(TOTAL_SEQUENCE_DURATION >= 10 && TOTAL_SEQUENCE_DURATION <= 15);
});

test('computeSequentialPlaneStage strictly finishes each plane before the next plane starts', () => {
  const midP1 = computeSequentialPlaneStage(PLANE_SEQUENCE_DURATION * 0.5, 0);
  const waitingP2 = computeSequentialPlaneStage(PLANE_SEQUENCE_DURATION * 0.5, 1);
  assert.equal(midP1.hasStarted, true);
  assert.equal(midP1.isCompleted, false);
  assert.equal(waitingP2.hasStarted, false);
  assert.equal(waitingP2.travelMix, 0);

  const doneP1 = computeSequentialPlaneStage(PLANE_SEQUENCE_DURATION + 0.4, 0);
  const activeP2 = computeSequentialPlaneStage(PLANE_SEQUENCE_DURATION + 0.4, 1);
  const waitingP3 = computeSequentialPlaneStage(PLANE_SEQUENCE_DURATION + 0.4, 2);
  assert.equal(doneP1.isCompleted, true);
  assert.equal(doneP1.posterRevealMix, 1);
  assert.equal(doneP1.planeOpacity, 0);
  assert.equal(activeP2.hasStarted, true);
  assert.equal(activeP2.isCompleted, false);
  assert.equal(waitingP3.hasStarted, false);

  const allDone = computeSequentialPlaneStage(TOTAL_SEQUENCE_DURATION + 1, 4);
  assert.equal(allDone.isCompleted, true);
  assert.equal(allDone.posterRevealMix, 1);
});

test('computeScrollSequenceProgress is monotonic, bounded [0..1], and reversible', () => {
  const vh = 836;
  const sectionH = vh * 4.8;
  const headerH = 64;

  const before = computeScrollSequenceProgress(1200, sectionH, vh, headerH, 0.18);
  const start = computeScrollSequenceProgress(headerH + vh * 0.18, sectionH, vh, headerH, 0.18);
  const mid = computeScrollSequenceProgress(headerH - vh * 1.8, sectionH, vh, headerH, 0.18);
  const end = computeScrollSequenceProgress(headerH + vh - sectionH, sectionH, vh, headerH, 0.18);
  const past = computeScrollSequenceProgress(-sectionH - 500, sectionH, vh, headerH, 0.18);

  assert.equal(before, 0);
  assert.equal(start, 0);
  assert.ok(mid > 0.4 && mid < 0.65);
  assert.equal(end, 1);
  assert.equal(past, 1);

  // Mobile per-poster scroll mapper checks
  assert.equal(computeMobilePosterScrollProgress(vh * 1.1, vh), 0);
  const mMid = computeMobilePosterScrollProgress(vh * 0.72, vh);
  assert.ok(mMid > 0.4 && mMid < 0.6);
  assert.equal(computeMobilePosterScrollProgress(vh * 0.4, vh), 1);
});

test('journeyMath generates smooth C1 Bézier paths, exact projections, and curvature banking', () => {
  assert.equal(JOURNEY_DESTINATIONS.length, 11);
  assert.equal(ROUTE_DESTINATIONS.length, 9);

  const svgPath = buildCatmullRomSvgPath([
    { x: 100, y: 0 },
    { x: 900, y: 400 },
    { x: 180, y: 900 },
    { x: 700, y: 1500 },
  ]);
  assert.ok(svgPath.startsWith('M 100.0 0.0 C '));
  assert.ok(svgPath.includes(' 700.0 1500.0'));

  const center = projectScreenToWorld(720, 418, 1440, 836, 12.2, 0, 42);
  assert.ok(Math.abs(center.x) < 0.01 && Math.abs(center.y) < 0.01 && center.z === 0);

  const bankLeft = computeCurvatureBank(0, 1, 0.3, 0.95);
  const bankRight = computeCurvatureBank(0, 1, -0.3, 0.95);
  assert.ok(bankLeft < 0 && bankRight > 0);
  assert.equal(computeCurvatureBank(0, 1, 0, 1), 0);

  assert.equal(computeRouteMasterProgress(200, 1000, 5000), 0);
  assert.equal(computeRouteMasterProgress(3000, 1000, 5000), 0.5);
  assert.equal(computeRouteMasterProgress(6000, 1000, 5000), 1);
  assert.equal(applySubtleDestinationPacing(0), 0);
  assert.equal(applySubtleDestinationPacing(1), 1);
  assert.ok(
    Math.abs(
      interpolateDepthAtProgress(0.5, [
        { progress: 0, depthZ: 0 },
        { progress: 1, depthZ: 1 },
      ]) - 0.5
    ) < 0.01
  );
});

test('computeFlightState and getNextDestination classify airport flight phases accurately', () => {
  assert.equal(computeFlightState(0.01, 0, 0, 1, false).phase, 'takeoff');
  assert.equal(computeFlightState(0.4, 0.35, 0.05, 0.06, true).phase, 'approach');
  assert.equal(computeFlightState(0.4, 0.35, 0.05, 0.06, true).arrivalState, 'approaching');
  assert.equal(computeFlightState(0.4, 0.35, 0.02, 0.02, false).phase, 'arrival');
  assert.equal(computeFlightState(0.4, 0.35, 0.02, 0.02, false).arrivalState, 'reached');
  assert.equal(computeFlightState(0.4, 0.45, 0.02, 0.05, false).phase, 'departure');
  assert.equal(computeFlightState(0.4, 0.5, 0.4, 0.2, false).phase, 'bank');
  assert.equal(computeFlightState(0.4, 0.5, 0.05, 0.2, false).phase, 'cruise');
  assert.equal(computeFlightState(0.99, 0.99, 0, 0, false).phase, 'complete');

  assert.equal(getNextDestination('hero')?.gate, 'GATE 01');
  assert.equal(getNextDestination('section-circle')?.sectionId, 'section-community');
  assert.equal(getNextDestination('section-finale'), null);
});

test('circleLogic ranks verified cards, tracks swipe/save/undo, and generates transparent reasons', () => {
  assert.equal(ALL_CIRCLE_CARDS.length, 13);

  const ranked = rankCircleCards(ALL_CIRCLE_CARDS, 'founder', ['entrepreneurship']);
  assert.equal(ranked.length, 13);
  assert.ok(ranked[0].goalTags.includes('entrepreneurship'));
  assert.ok(buildMatchReason(ranked[0], 'founder', ['entrepreneurship']).includes('entrepreneurship'));

  let st: CircleSessionState = { ...INITIAL_CIRCLE_STATE, stage: 'deck' };
  st = recordCircleDecision(st, ranked[0].id, 'interested', 2);
  assert.deepEqual(st.interestedIds, [ranked[0].id]);
  assert.equal(st.currentIndex, 1);
  assert.equal(st.stage, 'deck');

  st = toggleSavedCircleCard(st, ranked[1].id);
  assert.deepEqual(st.savedIds, [ranked[1].id]);

  st = recordCircleDecision(st, ranked[1].id, 'passed', 2);
  assert.equal(st.stage, 'results');
  assert.deepEqual(st.passedIds, [ranked[1].id]);

  st = undoCircleDecision(st);
  assert.equal(st.stage, 'deck');
  assert.equal(st.currentIndex, 1);
  assert.equal(st.passedIds.length, 0);
  // Bookmarks remain preserved across undo
  assert.deepEqual(st.savedIds, [ranked[1].id]);
});



