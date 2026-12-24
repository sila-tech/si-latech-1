/**
 * @fileoverview Pure-vector A3 Architectural CAD Beam & Block Laying Plan PDF Generator.
 *
 * Produces a clean structural laying drawing with:
 * - Outer millimeter dimension chains + grid bubbles (A, B, C...)
 * - 200mm bearing walls matching each room/bay
 * - Continuous precast beams extending 100–200mm onto supporting walls with centered BMxx tags
 * - Red X cross-out for staircase openings / open voids (no beams or blocks)
 * - Auto-tallied Beam Cutting Schedule, Drawing Legend, Site Notes & SilaPrecast Title Block
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface CadBaySpec {
  id: string;
  label: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  beamDir: 'h' | 'v';
  bearingMm: number;
  spacingMm: number;
  isVoid?: boolean;
  isDouble?: boolean;
}

export interface CadLayingPlanMeta {
  projectName: string;
  clientName?: string;
  location?: string;
  beamType: 'flat' | 'tbeam';
  sheetLabel?: string;
}

/**
 * Converts a saved project's flat room list into a clean, non-overlapping grid of
 * editable CAD bays (defaulting beams along each room's shorter span, 150mm bearing, 600mm spacing).
 */
export function roomsToDefaultCadBays(
  rooms: Array<{ name?: string; length?: number; width?: number }>,
  defaultBeamType: 'flat' | 'tbeam' = 'flat'
): CadBaySpec[] {
  const valid = (rooms || []).filter((r) => Number(r?.length) > 0 && Number(r?.width) > 0);
  if (valid.length === 0) {
    return [
      {
        id: 'bay-1',
        label: 'MAIN SLAB',
        xMm: 200,
        yMm: 200,
        wMm: 4000,
        hMm: 5000,
        beamDir: 'h',
        bearingMm: 150,
        spacingMm: defaultBeamType === 'tbeam' ? 600 : 550,
      },
    ];
  }

  const wallMm = 200;
  const cols = Math.max(1, Math.min(3, Math.ceil(Math.sqrt(valid.length))));
  const bays: CadBaySpec[] = [];

  let cursorX = wallMm;
  let cursorY = wallMm;
  let rowMaxH = 0;

  valid.forEach((r, idx) => {
    const label = String(r.name || `ROOM ${idx + 1}`).toUpperCase().slice(0, 22);
    const wMm = Math.max(800, Math.round(Number(r.width) * 1000));
    const hMm = Math.max(800, Math.round(Number(r.length) * 1000));
    const isBalcony = /balc|verand|veland/i.test(label);
    const isVoid = /stair|void|opening/i.test(label);
    // Standard structural rule: beams span the shorter side (except balconies where beams cantilever along longer side)
    const beamDir: 'h' | 'v' = isBalcony ? (wMm >= hMm ? 'h' : 'v') : wMm <= hMm ? 'h' : 'v';

    const colIdx = idx % cols;
    if (colIdx === 0 && idx > 0) {
      cursorX = wallMm;
      cursorY += rowMaxH + wallMm;
      rowMaxH = 0;
    }

    bays.push({
      id: `bay-${idx + 1}`,
      label,
      xMm: cursorX,
      yMm: cursorY,
      wMm,
      hMm,
      beamDir,
      bearingMm: 150,
      spacingMm: defaultBeamType === 'tbeam' ? 600 : 550,
      isVoid,
      isDouble: false,
    });

    cursorX += wMm + wallMm;
    rowMaxH = Math.max(rowMaxH, hMm);
  });

  return bays;
}

export function generateCadLayingPlanPdf(bays: CadBaySpec[], meta: CadLayingPlanMeta): void {
  const safeBays = bays.filter((b) => b.wMm >= 300 && b.hMm >= 300);
  if (safeBays.length === 0) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const sheetW = 420;
  const sheetH = 297;
  const panelX = 296;

  // Outer architectural frame
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.rect(8, 8, sheetW - 16, sheetH - 16);
  doc.setLineWidth(0.25);
  doc.rect(9.5, 9.5, sheetW - 19, sheetH - 19);
  doc.setLineWidth(0.45);
  doc.line(panelX, 9.5, panelX, sheetH - 9.5);

  // Compute overall bounding box in mm (incl. 200mm outer wall padding)
  const minXMm = Math.min(0, ...safeBays.map((b) => b.xMm - 200));
  const minYMm = Math.min(0, ...safeBays.map((b) => b.yMm - 200));
  const maxXMm = Math.max(...safeBays.map((b) => b.xMm + b.wMm + 200));
  const maxYMm = Math.max(...safeBays.map((b) => b.yMm + b.hMm + 200));
  const totalW = Math.max(1000, maxXMm - minXMm);
  const totalH = Math.max(1000, maxYMm - minYMm);

  // Fit cleanly inside left drawing canvas (28..272 x 42..266)
  const drawAreaW = 224;
  const drawAreaH = 212;
  const scale = Math.min(drawAreaW / totalW, drawAreaH / totalH);
  const ox = 36 + (drawAreaW - totalW * scale) / 2 - minXMm * scale;
  const oy = 48 + (drawAreaH - totalH * scale) / 2 - minYMm * scale;

  const px = (xMm: number) => ox + xMm * scale;
  const py = (yMm: number) => oy + yMm * scale;

  const systemLabel =
    meta.beamType === 'tbeam'
      ? 'PRESTRESSED T-BEAM SYSTEM & 150mm HOLLOW BLOCKS'
      : 'FLAT PRECAST BEAM SYSTEM & 120mm HOLLOW BLOCKS';

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(9, 83, 136);
  doc.text((meta.sheetLabel || 'BEAM & BLOCK LAYING PLAN').toUpperCase(), 18, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${systemLabel} · ALL DIMENSIONS IN MILLIMETRES (mm) · APPROX. SCALE 1:${Math.round(1 / scale)}`,
    18,
    25.5
  );

  // Wall collar behind each bay (clean 200mm bearing walls)
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  for (const bay of safeBays) {
    doc.rect(px(bay.xMm - 200), py(bay.yMm - 200), (bay.wMm + 400) * scale, (bay.hMm + 400) * scale, 'FD');
  }

  const beamSchedule = new Map<
    string,
    { mark: string; lengthM: number; count: number; zones: Set<string> }
  >();
  let totalBlocksEst = 0;
  let totalAreaSqm = 0;

  // Draw each bay
  for (const bay of safeBays) {
    const bx = px(bay.xMm);
    const by = py(bay.yMm);
    const bw = bay.wMm * scale;
    const bh = bay.hMm * scale;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.32);
    doc.rect(bx, by, bw, bh, 'FD');

    if (bay.isVoid) {
      doc.setFillColor(254, 242, 242);
      doc.rect(bx, by, bw, bh, 'FD');
      doc.setDrawColor(185, 28, 28);
      doc.setLineWidth(0.45);
      doc.line(bx, by, bx + bw, by + bh);
      doc.line(bx + bw, by, bx, by + bh);
      const pillW = Math.min(bw - 2, 28);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(bx + bw / 2 - pillW / 2, by + bh / 2 - 3.6, pillW, 7.2, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(Math.min(6.2, pillW * 0.24));
      doc.setTextColor(185, 28, 28);
      doc.text(bay.label.slice(0, 14), bx + bw / 2, by + bh / 2 - 0.5, { align: 'center' });
      doc.setFontSize(4.8);
      doc.text('OPEN VOID — NO SLAB', bx + bw / 2, by + bh / 2 + 2.2, { align: 'center' });
      continue;
    }

    const bearing = Math.max(0, Number(bay.bearingMm) || 150);
    const spacing = Math.max(300, Number(bay.spacingMm) || 600);
    const clearSpanMm = bay.beamDir === 'h' ? bay.wMm : bay.hMm;
    const runMm = bay.beamDir === 'h' ? bay.hMm : bay.wMm;

    const cutLenMm = Math.ceil((clearSpanMm + bearing * 2) / 100) * 100;
    const cutLenM = Number((cutLenMm / 1000).toFixed(1));
    const mark = `BM${Math.round(cutLenM * 10)}`;

    const beamPositions = Math.max(2, Math.floor((runMm - 150) / spacing) + 1);
    const totalPcsInBay = bay.isDouble ? beamPositions * 2 : beamPositions;
    const stepMm = beamPositions > 1 ? (runMm - 240) / (beamPositions - 1) : 0;

    const areaSqm = (bay.wMm / 1000) * (bay.hMm / 1000);
    totalAreaSqm += areaSqm;
    totalBlocksEst += Math.ceil(areaSqm * 7.5);

    const existing = beamSchedule.get(mark) || {
      mark,
      lengthM: cutLenM,
      count: 0,
      zones: new Set<string>(),
    };
    existing.count += totalPcsInBay;
    existing.zones.add(bay.label);
    beamSchedule.set(mark, existing);

    // Subtle hollow-block course lines
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.12);
    const courseStep = 250;
    const courses = Math.floor(clearSpanMm / courseStep);
    for (let c = 1; c < courses; c++) {
      if (bay.beamDir === 'h') {
        const cx = px(bay.xMm + c * courseStep);
        doc.line(cx, by, cx, by + bh);
      } else {
        const cy = py(bay.yMm + c * courseStep);
        doc.line(bx, cy, bx + bw, cy);
      }
    }

    // Draw continuous precast beams with bearing ends + centered BMxx tags
    const singleThick = Math.max(1.2, Math.min(2.6, 150 * scale));
    const pairGap = bay.isDouble ? 0.45 : 0;

    for (let i = 0; i < beamPositions; i++) {
      const offsetMm = beamPositions === 1 ? runMm / 2 : 120 + i * stepMm;
      const subShifts = bay.isDouble ? [-(singleThick + pairGap) / 2, (singleThick + pairGap) / 2] : [0];

      for (const sh of subShifts) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.22);

        if (bay.beamDir === 'h') {
          const bStartX = px(bay.xMm - bearing);
          const bEndX = px(bay.xMm + bay.wMm + bearing);
          const bY = py(bay.yMm + offsetMm) + sh - singleThick / 2;
          doc.rect(bStartX, bY, bEndX - bStartX, singleThick, 'FD');
          doc.setDrawColor(9, 83, 136);
          doc.setLineWidth(0.2);
          doc.line(bStartX, bY + singleThick / 2, bEndX, bY + singleThick / 2);
        } else {
          const bStartY = py(bay.yMm - bearing);
          const bEndY = py(bay.yMm + bay.hMm + bearing);
          const bX = px(bay.xMm + offsetMm) + sh - singleThick / 2;
          doc.rect(bX, bStartY, singleThick, bEndY - bStartY, 'FD');
          doc.setDrawColor(9, 83, 136);
          doc.setLineWidth(0.2);
          doc.line(bX + singleThick / 2, bStartY, bX + singleThick / 2, bEndY);
        }
      }

      // Centered BMxx tag per position
      if (bay.beamDir === 'h') {
        const tx = px(bay.xMm + bay.wMm / 2);
        const ty = py(bay.yMm + offsetMm);
        doc.setFillColor(255, 255, 255);
        doc.rect(tx - 4.4, ty - 1.5, 8.8, 3.0, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(4.7);
        doc.setTextColor(15, 23, 42);
        doc.text(bay.isDouble ? `${mark}x2` : mark, tx, ty + 0.85, { align: 'center' });
      } else {
        const tx = px(bay.xMm + offsetMm);
        const ty = py(bay.yMm + bay.hMm / 2);
        doc.setFillColor(255, 255, 255);
        doc.rect(tx - 1.5, ty - 4.4, 3.0, 8.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(4.3);
        doc.setTextColor(15, 23, 42);
        doc.text(bay.isDouble ? `${mark}x2` : mark, tx + 0.5, ty, { align: 'center', angle: 90 });
      }
    }

    // Room name + mm dimension badge drawn cleanly ON TOP
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(4.5);
    const fullBadge = `${bay.label} (${(bay.wMm / 1000).toFixed(2)}×${(bay.hMm / 1000).toFixed(2)}m)`;
    const badgeW = Math.min(bw - 1.5, doc.getTextWidth(fullBadge) + 3);
    const badgeText = doc.getTextWidth(fullBadge) + 3 <= bw - 1 ? fullBadge : bay.label;
    const lx = bx + bw / 2;
    const ly = by + 3.6;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.14);
    doc.roundedRect(lx - badgeW / 2, ly - 2.2, badgeW, 3.5, 0.6, 0.6, 'FD');
    doc.setTextColor(9, 83, 136);
    doc.text(badgeText, lx, ly + 0.55, { align: 'center' });
  }

  // Overall outer dimensions with architectural ticks
  const topY = py(minYMm) - 7;
  const leftX = px(minXMm) - 7;
  doc.setDrawColor(9, 83, 136);
  doc.setLineWidth(0.24);
  doc.setTextColor(9, 83, 136);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  // Top overall width
  doc.line(px(minXMm), topY, px(maxXMm), topY);
  doc.line(px(minXMm) - 1, topY + 1, px(minXMm) + 1, topY - 1);
  doc.line(px(maxXMm) - 1, topY + 1, px(maxXMm) + 1, topY - 1);
  doc.text(`${Math.round(totalW).toLocaleString()} mm`, (px(minXMm) + px(maxXMm)) / 2, topY - 1.4, {
    align: 'center',
  });
  // Left overall height
  doc.line(leftX, py(minYMm), leftX, py(maxYMm));
  doc.line(leftX - 1, py(minYMm) + 1, leftX + 1, py(minYMm) - 1);
  doc.line(leftX - 1, py(maxYMm) + 1, leftX + 1, py(maxYMm) - 1);
  doc.text(`${Math.round(totalH).toLocaleString()} mm`, leftX - 1.5, (py(minYMm) + py(maxYMm)) / 2, {
    align: 'center',
    angle: 90,
  });

  // Auto-placed Grid Bubbles along top (unique vertical wall lines)
  const uniqueGridX = Array.from(
    new Set(safeBays.flatMap((b) => [b.xMm, b.xMm + b.wMm]))
  ).sort((a, b) => a - b);
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  uniqueGridX.slice(0, 10).forEach((gx, idx) => {
    const cx = px(gx);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.1);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.line(cx, topY - 3, cx, py(maxYMm) + 4);
    doc.setLineDashPattern([], 0);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(9, 83, 136);
    doc.setLineWidth(0.22);
    doc.circle(cx, topY - 6, 2.3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(9, 83, 136);
    doc.text(letters[idx] || String(idx + 1), cx, topY - 4.7, { align: 'center' });
  });

  // ── RIGHT PANEL: Beam Cutting Schedule + Legend + Site Notes + Title Block ──
  const sortedMarks = Array.from(beamSchedule.values()).sort((a, b) => b.lengthM - a.lengthM);
  let totalBeamPcs = 0;
  let totalBeamLinearM = 0;
  const tableBody = sortedMarks.map((row) => {
    const subM = Number((row.lengthM * row.count).toFixed(1));
    totalBeamPcs += row.count;
    totalBeamLinearM += subM;
    return [
      row.mark,
      `${row.lengthM.toFixed(1)} m`,
      String(row.count),
      `${subM.toFixed(1)} m`,
      Array.from(row.zones).slice(0, 2).join(', '),
    ];
  });
  tableBody.push([
    'TOTAL',
    '—',
    String(totalBeamPcs),
    `${totalBeamLinearM.toFixed(1)} m`,
    `~${totalBlocksEst.toLocaleString()} blks`,
  ]);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('BEAM CUTTING SCHEDULE', panelX + 6, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Cut Length = Clear Span + Wall Bearing (both ends)', panelX + 6, 24.5);

  autoTable(doc, {
    startY: 28,
    margin: { left: panelX + 6, right: 14 },
    head: [['MARK', 'LENGTH', 'QTY', 'TOTAL (m)', 'ZONES']],
    body: tableBody,
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 2, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
    headStyles: { fillColor: [9, 83, 136], textColor: [255, 255, 255], fontStyle: 'bold' },
    didParseCell: (data) => {
      if (data.row.index === tableBody.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [238, 245, 250];
      }
    },
  });

  // Legend
  const legY = (doc as any).lastAutoTable.finalY + 9;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(panelX + 6, legY, 108, 28, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('DRAWING LEGEND', panelX + 10, legY + 5.8);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.rect(panelX + 10, legY + 9.5, 14, 2.8, 'FD');
  doc.setDrawColor(9, 83, 136);
  doc.line(panelX + 10, legY + 10.9, panelX + 24, legY + 10.9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  doc.text(
    meta.beamType === 'tbeam' ? 'Prestressed T-Beam (incl. bearing)' : 'Flat Precast Beam (incl. bearing)',
    panelX + 28,
    legY + 12
  );

  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(185, 28, 28);
  doc.rect(panelX + 10, legY + 15.8, 14, 3.6, 'FD');
  doc.line(panelX + 10, legY + 15.8, panelX + 24, legY + 19.4);
  doc.line(panelX + 24, legY + 15.8, panelX + 10, legY + 19.4);
  doc.text('Open Void / Staircase (NO slab)', panelX + 28, legY + 18.7);

  doc.setDrawColor(148, 163, 184);
  doc.line(panelX + 10, legY + 23.8, panelX + 24, legY + 23.8);
  doc.text(
    meta.beamType === 'tbeam' ? '150mm Hollow Blocks (250mm module)' : '120mm Hollow Blocks (250mm module)',
    panelX + 28,
    legY + 24.8
  );

  // Notes
  const notesY = legY + 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(9, 83, 136);
  doc.text('SITE INSTALLATION NOTES', panelX + 6, notesY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  const notes = [
    '1. Verify all wall dimensions on site before casting/dispatch.',
    `2. Lay ${meta.beamType === 'tbeam' ? 'T-Beams' : 'Flat Beams'} FIRST with 100–150mm bearing on both walls.`,
    meta.beamType === 'tbeam'
      ? '3. Zero formwork/props needed — place 150mm blocks snugly between beams.'
      : '3. Install light props & 3x2 timber guides before placing 120mm blocks.',
    '4. Do NOT lay beams or blocks inside any void marked with X.',
    '5. Lay BRC Mesh A142 and pour 50mm (2") concrete topping (1:2:4 mix).',
  ];
  notes.forEach((n, idx) => doc.text(n, panelX + 6, notesY + 5.2 + idx * 4.5));

  // Title Block
  const tbY = 230;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  doc.rect(panelX + 6, tbY, 108, 52, 'FD');
  doc.setFillColor(9, 83, 136);
  doc.rect(panelX + 6, tbY, 108, 12, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('SILAPRECAST & ECOSLABS', panelX + 10, tbY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text('Ruiru, Behind Rubis · +254 185 218 251 · silaprecast.co.ke', panelX + 10, tbY + 9.8);

  const tbRows: Array<[string, string]> = [
    ['PROJECT:', `${meta.projectName.slice(0, 32)} (${totalAreaSqm.toFixed(1)} m²)`],
    ['CLIENT:', `${(meta.clientName || 'N/A').slice(0, 22)}${meta.location ? ` — ${meta.location.slice(0, 18)}` : ''}`],
    ['SYSTEM:', meta.beamType === 'tbeam' ? 'Prestressed T-Beams & 150mm Blocks' : 'Flat Precast Beams & 120mm Blocks'],
    ['TOTALS:', `${totalBeamPcs} pcs (${totalBeamLinearM.toFixed(1)} m) · ~${totalBlocksEst.toLocaleString()} blocks`],
    ['SHEET:', `SL-01 · ${new Date().toLocaleDateString('en-GB')}`],
  ];
  let rY = tbY + 18;
  for (const [k, v] of tbRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(100, 116, 139);
    doc.text(k, panelX + 10, rY);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(6.7);
    doc.text(v, panelX + 29, rY);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.15);
    doc.line(panelX + 8, rY + 2.2, panelX + 112, rY + 2.2);
    rY += 6.6;
  }

  const safeSlug = (meta.projectName || 'Site').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 36);
  doc.save(`CAD-Laying-Plan-${safeSlug}.pdf`);
}
