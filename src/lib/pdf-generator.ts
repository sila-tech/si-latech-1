import fs from 'fs';
import path from 'path';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  calculateProjectTotals,
  DEFAULTS,
  getBeamUnitWeightKg,
  getBlockUnitWeightKg,
} from './calculator';

export interface QuoteCalculationResult {
  buffer: Buffer;
  invoiceNumber: string;
  invoiceDate: string;
  totals: {
    totalArea: number;
    totalBlocks: number;
    totalActualBeamLength: number;
    totalInvoiceBeamLength: number;
    totalTonnage: number;
    beamsTonnage: number;
    blocksTonnage: number;
    beamPricePerMeter: number;
    blockPrice: number;
    beamsTotal: number;
    blocksTotal: number;
    grandTotal: number;
    currency: string;
  };
  rooms: any[];
}

let cachedLogoDataUrl: string | null | undefined;

function getServerLogoDataUrl(): string | null {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  const candidates = [
    path.join(process.cwd(), 'public', 'logo.png'),
    path.join(process.cwd(), '.next', 'static', 'logo.png'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const b64 = fs.readFileSync(p).toString('base64');
        cachedLogoDataUrl = `data:image/png;base64,${b64}`;
        return cachedLogoDataUrl;
      }
    } catch {
      // try next path
    }
  }
  cachedLogoDataUrl = null;
  return null;
}

/**
 * Generates the exact official SilaPrecast & EcoSlabs Quotation PDF (matching
 * the website & /admin official quote template pixel-for-pixel, including logo,
 * 2-column Quote To / Site & Specification, Tonnage + Blue Balance Due boxes,
 * red transport NB, and official PROMAX KENYA LTD Notes & Terms).
 */
export async function generateQuotePdfDetails(clientInfo: any, rooms: any[]): Promise<QuoteCalculationResult> {
  const doc = new jsPDF();
  const primaryColor = '#095388';
  const darkInk = '#141619';
  const invoiceDate = clientInfo?.invoiceDate || new Date().toLocaleDateString('en-GB');
  const invoiceNumber =
    clientInfo?.invoiceNumber || clientInfo?.quoteReference || `SILA-${String(Date.now()).slice(-6)}`;

  const isTBeam = clientInfo?.beamType === 'tbeam';
  const customBeamPrice =
    typeof clientInfo?.beamPrice === 'number' && clientInfo.beamPrice > 0
      ? clientInfo.beamPrice
      : typeof clientInfo?.beamPricePerMeter === 'number' && clientInfo.beamPricePerMeter > 0
      ? clientInfo.beamPricePerMeter
      : undefined;
  const customBlockPrice =
    typeof clientInfo?.blockPrice === 'number' && clientInfo.blockPrice > 0
      ? clientInfo.blockPrice
      : undefined;

  const BLOCK_PRICE =
    customBlockPrice ?? (isTBeam ? clientInfo?.blockTbeamRate || 100 : clientInfo?.blockFlatRate || 85);
  const BEAM_PRICE_PER_METER =
    customBeamPrice ?? (isTBeam ? clientInfo?.beamTbeamRate || 1200 : clientInfo?.beamFlatRate || 520);
  const fallbackMargin =
    typeof clientInfo?.profitMarginPercentage === 'number' &&
    !Number.isNaN(clientInfo.profitMarginPercentage)
      ? clientInfo.profitMarginPercentage
      : DEFAULTS.profitMarginPercentage ?? 15;
  const flatProfitMarginPercentage =
    typeof clientInfo?.flatProfitMarginPercentage === 'number' &&
    !Number.isNaN(clientInfo.flatProfitMarginPercentage)
      ? clientInfo.flatProfitMarginPercentage
      : fallbackMargin;
  const tbeamProfitMarginPercentage =
    typeof clientInfo?.tbeamProfitMarginPercentage === 'number' &&
    !Number.isNaN(clientInfo.tbeamProfitMarginPercentage)
      ? clientInfo.tbeamProfitMarginPercentage
      : fallbackMargin;
  const profitMarginPercentage = isTBeam ? tbeamProfitMarginPercentage : flatProfitMarginPercentage;
  const singleBeamsOnly =
    clientInfo?.singleBeamsOnly !== undefined ? Boolean(clientInfo.singleBeamsOnly) : true;

  const defaultsWithBeamType = {
    ...DEFAULTS,
    beamType: (isTBeam ? 'tbeam' : 'flat') as 'flat' | 'tbeam',
    beamFlatRate: clientInfo?.beamFlatRate || DEFAULTS.beamFlatRate,
    beamTbeamRate: clientInfo?.beamTbeamRate || DEFAULTS.beamTbeamRate,
    blockFlatRate: clientInfo?.blockFlatRate || DEFAULTS.blockFlatRate,
    blockTbeamRate: clientInfo?.blockTbeamRate || DEFAULTS.blockTbeamRate,
    profitMarginPercentage,
    flatProfitMarginPercentage,
    tbeamProfitMarginPercentage,
    singleBeamsOnly,
    forceSingleBeams: singleBeamsOnly,
  };
  const wallPanelsOrder:
    | {
        wallMode?: 'house' | 'perimeter';
        panelCount: number;
        panelHeightM: number;
        sectionCount?: number;
        panelsPerSection?: number;
        invoicedLinearMetres: number;
        ratePerMetre: number;
        panelsSupplyCost: number;
        accessoryType?: 'h_columns' | 'c_channels';
        accessoryLabel?: string;
        accessoryCount: number;
        accessoryRate: number;
        accessoryTotalCost: number;
        totalSupplyCost: number;
        estimatedTonnes: number;
        netWallLengthFt?: number;
        netWallLengthM?: number;
        doorCount?: number;
        gateWidthM?: number;
        plotSummary?: string;
      }
    | undefined =
    clientInfo?.wallPanelsOrder && Number(clientInfo.wallPanelsOrder.panelCount) > 0
      ? (() => {
          const wp = clientInfo.wallPanelsOrder;
          const panelCount = Number(wp.panelCount);
          const panelHeightM = Number(wp.panelHeightM) || 2.7;
          const invoicedLinearMetres = Number(wp.invoicedLinearMetres) || panelCount * panelHeightM;
          const ratePerMetre = Number(wp.ratePerMetre) || 900;
          const panelsSupplyCost =
            Number(wp.panelsSupplyCost) || Math.round(invoicedLinearMetres * ratePerMetre);
          const accessoryCount = Number(wp.accessoryCount) || 0;
          const accessoryRate =
            Number(wp.accessoryRate) || (wp.wallMode === 'perimeter' ? 3500 : 1100);
          const accessoryTotalCost =
            Number(wp.accessoryTotalCost) || Math.round(accessoryCount * accessoryRate);
          const totalSupplyCost =
            Number(wp.totalSupplyCost) || panelsSupplyCost + accessoryTotalCost;
          return {
            wallMode: wp.wallMode === 'perimeter' ? 'perimeter' : 'house',
            panelCount,
            panelHeightM,
            sectionCount: wp.sectionCount ? Number(wp.sectionCount) : undefined,
            panelsPerSection: wp.panelsPerSection ? Number(wp.panelsPerSection) : 4,
            invoicedLinearMetres,
            ratePerMetre,
            panelsSupplyCost,
            accessoryType: wp.accessoryType || (wp.wallMode === 'perimeter' ? 'h_columns' : 'c_channels'),
            accessoryLabel:
              wp.accessoryLabel ||
              (wp.wallMode === 'perimeter'
                ? 'Precast H-Columns (3.0m spacing, 2 per corner)'
                : 'C-Channels 2.0m (Top Tie Channels)'),
            accessoryCount,
            accessoryRate,
            accessoryTotalCost,
            totalSupplyCost,
            estimatedTonnes: Number(wp.estimatedTonnes) || 0,
            netWallLengthFt: wp.netWallLengthFt ? Number(wp.netWallLengthFt) : undefined,
            netWallLengthM: wp.netWallLengthM ? Number(wp.netWallLengthM) : undefined,
            doorCount: wp.doorCount ? Number(wp.doorCount) : 0,
            gateWidthM: wp.gateWidthM ? Number(wp.gateWidthM) : 0,
            plotSummary: wp.plotSummary ? String(wp.plotSummary) : undefined,
          };
        })()
      : undefined;

  const beamsOnlyOrder:
    | { pieces: number; lengthM: number; totalMetres: number }
    | undefined =
    !wallPanelsOrder && clientInfo?.beamsOnlyOrder && Number(clientInfo.beamsOnlyOrder.totalMetres) > 0
      ? {
          pieces: Number(clientInfo.beamsOnlyOrder.pieces) || 1,
          lengthM: Number(clientInfo.beamsOnlyOrder.lengthM) || Number(clientInfo.beamsOnlyOrder.totalMetres),
          totalMetres: Number(clientInfo.beamsOnlyOrder.totalMetres),
        }
      : undefined;

  const totals = wallPanelsOrder
    ? {
        totalArea: Number((wallPanelsOrder.panelCount * 0.6 * wallPanelsOrder.panelHeightM).toFixed(2)),
        totalBlocks: 0,
        totalActualBeamLength: wallPanelsOrder.invoicedLinearMetres,
        totalInvoiceBeamLength: wallPanelsOrder.invoicedLinearMetres,
      }
    : beamsOnlyOrder
    ? {
        totalArea: 0,
        totalBlocks: 0,
        totalActualBeamLength: beamsOnlyOrder.totalMetres,
        totalInvoiceBeamLength: beamsOnlyOrder.totalMetres,
      }
    : calculateProjectTotals(rooms, defaultsWithBeamType);

  const blocksTotal = wallPanelsOrder ? 0 : totals.totalBlocks * BLOCK_PRICE;
  const beamsTotal = wallPanelsOrder
    ? wallPanelsOrder.totalSupplyCost
    : totals.totalInvoiceBeamLength * BEAM_PRICE_PER_METER;
  const grandTotal = wallPanelsOrder ? wallPanelsOrder.totalSupplyCost : blocksTotal + beamsTotal;
  const beamUnitWeightKg = getBeamUnitWeightKg(isTBeam ? 'tbeam' : 'flat');
  const blockUnitWeightKg = getBlockUnitWeightKg(isTBeam ? 'tbeam' : 'flat');
  const beamsTonnage = wallPanelsOrder
    ? wallPanelsOrder.estimatedTonnes
    : typeof (totals as any).beamsTonnage === 'number'
      ? (totals as any).beamsTonnage
      : (totals.totalInvoiceBeamLength * beamUnitWeightKg) / 1000;
  const blocksTonnage = wallPanelsOrder
    ? 0
    : typeof (totals as any).blocksTonnage === 'number'
      ? (totals as any).blocksTonnage
      : (totals.totalBlocks * blockUnitWeightKg) / 1000;
  const totalTonnage = wallPanelsOrder
    ? wallPanelsOrder.estimatedTonnes
    : typeof (totals as any).totalTonnage === 'number'
      ? (totals as any).totalTonnage
      : beamsTonnage + blocksTonnage;
  const totalArea = Number(totals.totalArea || 0);
  const brcRollsNeeded = Math.max(1, Math.ceil(totalArea / 115.2));

  const fmtMoney = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // --- Official Header (Logo + Brand Left, Official Quote & Contacts Right) ---
  const logoDataUrl = getServerLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 14, 7, 16, 16);
    } catch {
      // non-fatal
    }
  }

  const brandX = logoDataUrl ? 33 : 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(primaryColor);
  doc.text('SILAPRECAST & ECOSLABS', brandX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text('Precast Concrete Beam & Block Systems', brandX, 19.2);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(120);
  doc.text('A better, simpler & cost-effective way to build.', brandX, 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(primaryColor);
  doc.text('OFFICIAL QUOTE', 196, 13, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(95);
  doc.text('Ruiru, Behind Rubis Petrol Station', 196, 18, { align: 'right' });
  doc.text('Tel: +254 185 218 251 | sales@silaprecast.co.ke', 196, 22.5, { align: 'right' });
  doc.text('Web: silaprecast.co.ke', 196, 27, { align: 'right' });

  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.5);
  doc.line(14, 31, 196, 31);

  // Sanitize strings for jsPDF standard Helvetica font (strips emojis/non-ASCII that cause garbled wide spacing & column overlap)
  const cleanPdfText = (val: any, fallback = 'N/A'): string => {
    const cleaned = String(val ?? '')
      .replace(/[—–]/g, '-')
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned || fallback;
  };

  // --- 2-Column QUOTE TO & SITE & SPECIFICATION ---
  const invoiceToX = 14;
  const shipToX = 112;
  const colWidth = 84;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(primaryColor);
  doc.text('QUOTE TO', invoiceToX, 39);
  doc.text('SITE & SPECIFICATION', shipToX, 39);

  const systemLabel = isTBeam ? 'Prestressed T-Beam System' : 'Prestressed Flat Beam System';
  const safeClientName = cleanPdfText(clientInfo?.clientName, 'Valued Client');
  const contact = cleanPdfText(clientInfo?.clientContact || clientInfo?.phone || clientInfo?.contact, 'N/A');
  const location = cleanPdfText(clientInfo?.projectLocation || clientInfo?.siteLocation || clientInfo?.location, 'N/A');
  const rawProjectName = cleanPdfText(clientInfo?.projectName, `Slab Quote - ${safeClientName}`);
  const projectName = rawProjectName.replace(/^WhatsApp Quote\s*-\s*/i, 'Slab Quote - ');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(50);

  const drawColLines = (x: number, startY: number, items: string[], maxW: number) => {
    let y = startY;
    items.forEach((line) => {
      const wrapped = doc.splitTextToSize(cleanPdfText(line, ''), maxW);
      doc.text(wrapped, x, y);
      y += wrapped.length * 4.5 + 0.8;
    });
    return y;
  };

  const leftEndY = drawColLines(
    invoiceToX,
    44.5,
    [
      `Client Name: ${safeClientName}`,
      `Project: ${projectName}`,
      `Contact: ${contact}`,
      `Contact Person: ${cleanPdfText(clientInfo?.contactPerson, safeClientName)}`,
    ],
    92
  );

  const rightEndY = drawColLines(
    shipToX,
    44.5,
    [
      `Site Location: ${location}`,
      `System: ${
        wallPanelsOrder
          ? wallPanelsOrder.wallMode === 'perimeter'
            ? 'Precast Perimeter Wall (Panels + H-Columns)'
            : 'Precast House Wall Panels (4" x 2ft + C-Channels)'
          : `${systemLabel}${beamsOnlyOrder ? ' (Beams Only)' : ''}`
      }`,
      wallPanelsOrder
        ? wallPanelsOrder.wallMode === 'perimeter'
          ? `Perimeter Wall: ${wallPanelsOrder.sectionCount || Math.ceil(wallPanelsOrder.panelCount / 4)} sections x 4 panels (${wallPanelsOrder.panelCount} pcs, ${wallPanelsOrder.accessoryCount} H-Columns)`
          : `House Walling: ${wallPanelsOrder.panelCount} panels x ${wallPanelsOrder.panelHeightM}m${wallPanelsOrder.accessoryCount > 0 ? ` + ${wallPanelsOrder.accessoryCount} C-Channels` : ''}`
        : beamsOnlyOrder
        ? `Beam Order: ${beamsOnlyOrder.pieces} pcs x ${beamsOnlyOrder.lengthM}m (${beamsOnlyOrder.totalMetres.toFixed(1)} m)`
        : `Total Slab Area: ${totalArea.toFixed(2)} sq.m`,
      `Quote No.: ${cleanPdfText(invoiceNumber)} | Date: ${cleanPdfText(invoiceDate)}`,
    ],
    colWidth
  );

  const tableStartY = Math.max(leftEndY, rightEndY) + 5;

  // --- Official Line Items Table ---
  const tableRows: string[][] = wallPanelsOrder
    ? [
        [
          wallPanelsOrder.wallMode === 'perimeter'
            ? `Precast Perimeter Wall Panels 3.0m (${wallPanelsOrder.sectionCount || Math.ceil(wallPanelsOrder.panelCount / 4)} sections x 4 panels = ${wallPanelsOrder.panelCount} pcs)`
            : `Precast House Wall Panels 4" x 2ft (${wallPanelsOrder.panelCount} pcs x ${wallPanelsOrder.panelHeightM}m)`,
          `${wallPanelsOrder.invoicedLinearMetres.toFixed(2)} m`,
          fmtMoney(wallPanelsOrder.ratePerMetre),
          fmtMoney(wallPanelsOrder.panelsSupplyCost),
        ],
        ...(wallPanelsOrder.accessoryCount > 0
          ? [
              [
                wallPanelsOrder.wallMode === 'perimeter'
                  ? 'Precast H-Columns (3.0m spacing, 2 per corner, up to gate)'
                  : 'C-Channels 2.0m (Top Tie Channels)',
                `${wallPanelsOrder.accessoryCount} pcs`,
                fmtMoney(wallPanelsOrder.accessoryRate),
                fmtMoney(wallPanelsOrder.accessoryTotalCost),
              ],
            ]
          : []),
      ]
    : [
        [
          beamsOnlyOrder
            ? `${isTBeam ? 'Prestressed T-Beams' : 'Prestressed Flat Beams'} (${beamsOnlyOrder.pieces} pcs x ${beamsOnlyOrder.lengthM}m)`
            : isTBeam
            ? 'Prestressed T-Beams (m)'
            : 'Prestressed Flat Beams (m)',
          `${totals.totalInvoiceBeamLength.toFixed(2)} m`,
          fmtMoney(BEAM_PRICE_PER_METER),
          fmtMoney(beamsTotal),
        ],
      ];
  if (!beamsOnlyOrder && !wallPanelsOrder) {
    tableRows.push([
      isTBeam ? 'T-Beam Hollow Blocks 150mm (pcs)' : 'Flat Beam Hollow Blocks 120mm (pcs)',
      `${totals.totalBlocks.toLocaleString()} pcs`,
      fmtMoney(BLOCK_PRICE),
      fmtMoney(blocksTotal),
    ]);
  }

  autoTable(doc, {
    startY: tableStartY,
    head: [['DESCRIPTION', 'QTY / MTRS', 'RATE (KES)', 'AMOUNT (KES)']],
    body: tableRows,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [9, 83, 136], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 3.5, fontStyle: 'bold', textColor: 30 },
    columnStyles: {
      0: { cellWidth: 88 },
      1: { halign: 'right', cellWidth: 30 },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', cellWidth: 34 },
    },
  });

  let finalY = (doc as any).lastAutoTable?.finalY ?? tableStartY + 40;

  // --- Side-by-side Prominent Total Estimated Tonnage & Solid Blue Balance Due Boxes ---
  finalY += 9;

  // Left Box: Total Estimated Tonnage
  doc.setFillColor(246, 245, 242);
  doc.setDrawColor(216, 213, 205);
  doc.roundedRect(14, finalY, 84, 19, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 106, 118);
  doc.text('TOTAL ESTIMATED TONNAGE', 18, finalY + 5.5);
  doc.setFontSize(12);
  doc.setTextColor(darkInk);
  doc.text(`${totalTonnage.toFixed(2)} Tonnes`, 18, finalY + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(90, 96, 108);
  doc.text(
    wallPanelsOrder
      ? wallPanelsOrder.wallMode === 'perimeter'
        ? `Panels: ${wallPanelsOrder.panelCount} pcs   |   H-Columns: ${wallPanelsOrder.accessoryCount} pcs`
        : `Panels: ${wallPanelsOrder.panelCount} pcs   |   C-Channels: ${wallPanelsOrder.accessoryCount} pcs`
      : `Beams: ${beamsTonnage.toFixed(2)} t   |   Blocks: ${blocksTonnage.toFixed(2)} t`,
    18,
    finalY + 16.8
  );

  // Right Box: Balance Due (Solid Primary Blue)
  doc.setFillColor(9, 83, 136);
  doc.roundedRect(104, finalY, 92, 19, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(210, 230, 245);
  doc.text(
    wallPanelsOrder
      ? wallPanelsOrder.wallMode === 'perimeter'
        ? 'BALANCE DUE (PERIMETER WALL)'
        : 'BALANCE DUE (HOUSE WALLING)'
      : 'BALANCE DUE (BEAMS & BLOCKS)',
    192,
    finalY + 6,
    { align: 'right' }
  );
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(`KES ${fmtMoney(grandTotal)}`, 192, finalY + 14, { align: 'right' });

  // --- Red Transport NB ---
  finalY += 26;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor('#D32F2F');
  doc.text('NB: Transportation of all materials is to be paid for by the customer.', 14, finalY);

  // --- Official Notes & Terms (Matches Website Official Quote) ---
  let notesY = finalY + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(primaryColor);
  doc.text('NOTES & TERMS', 14, notesY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(55);
  notesY += 5.5;

  const printNote = (text: string) => {
    const lines = doc.splitTextToSize(text, 182);
    doc.text(lines, 14, notesY);
    notesY += lines.length * 4.2 + 2;
  };

  printNote(
    wallPanelsOrder
      ? wallPanelsOrder.wallMode === 'perimeter'
        ? '1. Scope: This quotation covers Precast Perimeter Wall Panels (3.0m) and Precast H-Columns supply only. Excavation, mass concrete for column bases, gate works, and installation labour are excluded.'
        : '1. Scope: This quotation covers Precast House Wall Panels (4" x 2ft) and 2.0m C-Channels supply only. Foundation works, RC columns/ring beam, cement, sand, ballast, and installation labour are excluded.'
      : `1. Scope: This quotation covers Precast Beams and Hollow Infill Blocks only. Cement, sand, ballast, timber props, and BRC mesh (est. ${brcRollsNeeded} roll(s) of 48m x 2.4m) are excluded.`
  );
  printNote(
    wallPanelsOrder
      ? '2. Payment: All payments for precast wall panels are to be made to PROMAX KENYA LTD.'
      : '2. Payment: All payments for beams and blocks are to be made to PROMAX KENYA LTD.'
  );
  printNote(
    '3. Terms of Payment: A 50% deposit must be made by the client before materials are processed, and the remaining 50% balance before materials are dispatched.'
  );
  printNote('4. Installation Support: We provide a qualified technician paid by the client.');

  const arrayBuffer = doc.output('arraybuffer');
  const buffer = Buffer.from(arrayBuffer);

  return {
    buffer,
    invoiceNumber,
    invoiceDate,
    totals: {
      totalArea: Number(totalArea.toFixed(2)),
      totalBlocks: totals.totalBlocks,
      totalActualBeamLength: Number((totals.totalActualBeamLength || 0).toFixed(2)),
      totalInvoiceBeamLength: Number((totals.totalInvoiceBeamLength || 0).toFixed(2)),
      totalTonnage: Number(totalTonnage.toFixed(2)),
      beamsTonnage: Number(beamsTonnage.toFixed(2)),
      blocksTonnage: Number(blocksTonnage.toFixed(2)),
      beamPricePerMeter: BEAM_PRICE_PER_METER,
      blockPrice: BLOCK_PRICE,
      beamsTotal,
      blocksTotal,
      grandTotal,
      currency: 'KES',
    },
    rooms,
  };
}

export async function generateQuotePdfBuffer(clientInfo: any, rooms: any[]): Promise<Buffer> {
  const result = await generateQuotePdfDetails(clientInfo, rooms);
  return result.buffer;
}
