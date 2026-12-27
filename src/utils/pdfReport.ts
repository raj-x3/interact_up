import { jsPDF } from 'jspdf';
import {
  type AuditEntry,
  FIELD_LAB_SIMULATION_NOTICE,
  MISSION_BRIEF,
} from '../data/fieldLab';
import { computeAuditAnalysis } from './logic';

export function downloadMysteryAuditPdf(entries: AuditEntry[], auditorName: string): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const analysis = computeAuditAnalysis(entries);
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensurePage = (neededHeight: number) => {
    if (y + neededHeight > 274) {
      doc.addPage();
      y = 18;
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text(
        'INTERACTUP FIELD LAB — FICTIONAL DEMONSTRATION SIMULATION REPORT',
        margin,
        10
      );
      doc.line(margin, 12, pageWidth - margin, 12);
    }
  };

  // Top Band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 36, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('InteractUp Field Lab', margin, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(219, 234, 254);
  doc.text('Mystery Audit Simulation Report · Fictional Training Scenario', margin, 23);
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Ref: ${MISSION_BRIEF.code}   |   Date: ${dateStr}   |   Observer: ${auditorName || 'Simulation Visitor'}`, margin, 30);

  y = 45;

  // Disclaimer notice
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 119, 6);
  doc.rect(margin, y, contentWidth, 14, 'FD');
  doc.setTextColor(120, 53, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SIMULATION DISCLAIMER', margin + 4, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const disclaimerLines = doc.splitTextToSize(FIELD_LAB_SIMULATION_NOTICE, contentWidth - 8);
  doc.text(disclaimerLines, margin + 4, y + 9.5);
  y += 22;

  // Mission Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Mission Summary', margin, y);
  y += 5.5;
  doc.setDrawColor(226, 221, 211);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Environment: ${MISSION_BRIEF.storeName}`, margin, y);
  y += 5;
  doc.text(`Context: ${MISSION_BRIEF.location}`, margin, y);
  y += 5;
  const objLines = doc.splitTextToSize(`Objective: ${MISSION_BRIEF.objective}`, contentWidth);
  doc.text(objLines, margin, y);
  y += objLines.length * 4.5 + 4;

  // Scorecards row
  const boxW = (contentWidth - 9) / 4;
  const cards = [
    { label: 'DEMO RUBRIC', value: `${analysis.readinessScore}/100` },
    { label: 'COMPLIANT', value: String(analysis.compliantCount) },
    { label: 'NEEDS ATTENTION', value: String(analysis.attentionCount) },
    { label: 'CRITICAL ISSUES', value: String(analysis.criticalCount) },
  ];
  cards.forEach((c, idx) => {
    const x = margin + idx * (boxW + 3);
    doc.setFillColor(243, 239, 232);
    doc.rect(x, y, boxW, 18, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(92, 102, 119);
    doc.text(c.label, x + 4, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(c.value, x + 4, y + 13.5);
  });
  y += 26;

  // Completed Checklist & Observations
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Completed Observation Checklist', margin, y);
  y += 5.5;
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  entries.forEach((entry, idx) => {
    const noteLines = doc.splitTextToSize(
      `Observation: ${entry.notes || 'No custom note entered.'}`,
      contentWidth - 8
    );
    const recLines = doc.splitTextToSize(
      `Recommendation: ${entry.recommendation || 'Continue standard monitoring.'}`,
      contentWidth - 8
    );
    const blockH = 14 + noteLines.length * 4.2 + recLines.length * 4.2;
    ensurePage(blockH + 4);

    doc.setFillColor(250, 248, 244);
    doc.setDrawColor(226, 221, 211);
    doc.rect(margin, y, contentWidth, blockH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${idx + 1}. ${entry.zoneName}`, margin + 4, y + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(29, 78, 216);
    doc.text(`${entry.category}  ·  ${entry.status}  ·  Severity: ${entry.severity}`, margin + 4, y + 10.5);

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8.5);
    doc.text(noteLines, margin + 4, y + 16);
    doc.setTextColor(15, 23, 42);
    doc.text(recLines, margin + 4, y + 16 + noteLines.length * 4.2 + 1.5);

    y += blockH + 4;
  });

  // Priority findings & Completion Summary
  ensurePage(38);
  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Priority Findings & Completion Summary', margin, y);
  y += 5.5;
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const summaryText =
    analysis.priorityFindings.length > 0
      ? `Across ${analysis.totalZones} inspected zones (${analysis.inspectedCount} reviewed directly in simulation), ${analysis.priorityFindings.length} item(s) require follow-up action (${analysis.severityCounts.High} High, ${analysis.severityCounts.Medium} Medium, ${analysis.severityCounts.Low} Low severity). Recommended priority order begins with ${analysis.priorityFindings[0].zoneName}.`
      : `All ${analysis.totalZones} zones were marked compliant in this simulation run. Maintain routine monitoring checklists across shifts.`;
  const sumLines = doc.splitTextToSize(summaryText, contentWidth);
  doc.text(sumLines, margin, y);
  y += sumLines.length * 4.6 + 8;

  // Footer
  doc.setDrawColor(226, 221, 211);
  doc.line(margin, 283, pageWidth - margin, 283);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Generated locally in browser via InteractUp Field Lab · https://interactup.in/ · Fictional Training Output',
    margin,
    288
  );

  const fileName = `interactup-mystery-audit-simulation-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
  return fileName;
}
