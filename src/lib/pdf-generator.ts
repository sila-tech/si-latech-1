import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calculateProjectTotals, DEFAULTS } from './calculator';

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

export async function generateQuotePdfDetails(clientInfo: any, rooms: any[]): Promise<QuoteCalculationResult> {
  const doc = new jsPDF();
  const primaryColor = '#095388';
  const invoiceDate = clientInfo?.invoiceDate || new Date().toLocaleDateString('en-GB');
  const invoiceNumber = clientInfo?.invoiceNumber || clientInfo?.quoteReference || `SILA-${String(Date.now()).slice(-6)}`;
  
  const isTBeam = clientInfo?.beamType === 'tbeam';
  const customBeamPrice = typeof clientInfo?.beamPrice === 'number' && clientInfo.beamPrice > 0
    ? clientInfo.beamPrice
    : (typeof clientInfo?.beamPricePerMeter === 'number' && clientInfo.beamPricePerMeter > 0 ? clientInfo.beamPricePerMeter : undefined);
  const customBlockPrice = typeof clientInfo?.blockPrice === 'number' && clientInfo.blockPrice > 0 ? clientInfo.blockPrice : undefined;

  const BLOCK_PRICE = customBlockPrice ?? (isTBeam ? (clientInfo?.blockTbeamRate || 100) : (clientInfo?.blockFlatRate || 85));
  const BEAM_PRICE_PER_METER = customBeamPrice ?? (isTBeam ? (clientInfo?.beamTbeamRate || 1200) : (clientInfo?.beamFlatRate || 520));
  const profitMarginPercentage =
    typeof clientInfo?.profitMarginPercentage === 'number' && !Number.isNaN(clientInfo.profitMarginPercentage)
      ? clientInfo.profitMarginPercentage
      : DEFAULTS.profitMarginPercentage;
  const singleBeamsOnly = clientInfo?.singleBeamsOnly !== undefined ? Boolean(clientInfo.singleBeamsOnly) : true;

  const defaultsWithBeamType = {
    ...DEFAULTS,
    beamType: (isTBeam ? 'tbeam' : 'flat') as 'flat' | 'tbeam',
    beamFlatRate: clientInfo?.beamFlatRate || DEFAULTS.beamFlatRate,
    beamTbeamRate: clientInfo?.beamTbeamRate || DEFAULTS.beamTbeamRate,
    blockFlatRate: clientInfo?.blockFlatRate || DEFAULTS.blockFlatRate,
    blockTbeamRate: clientInfo?.blockTbeamRate || DEFAULTS.blockTbeamRate,
    profitMarginPercentage,
    singleBeamsOnly,
    forceSingleBeams: singleBeamsOnly,
  };
  const totals = calculateProjectTotals(rooms, defaultsWithBeamType);
  
  const blocksTotal = totals.totalBlocks * BLOCK_PRICE;
  const beamsTotal = totals.totalInvoiceBeamLength * BEAM_PRICE_PER_METER;
  const grandTotal = blocksTotal + beamsTotal;
  const beamsTonnage = (totals.totalInvoiceBeamLength * 18) / 1000;
  const blocksTonnage = (totals.totalBlocks * 12) / 1000;
  const totalTonnage = beamsTonnage + blocksTonnage;

  // Header Bar
  doc.setFillColor(9, 83, 136); // #095388
  doc.rect(0, 0, 210, 7, 'F');

  // Left Column: Company Brand & Contacts
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(primaryColor);
  doc.text('SILAPRECAST & ECOSLABS', 14, 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(85);
  doc.text('Precast Concrete Beam & Block Slab Systems', 14, 24.5);
  doc.text('Head Office: Ruiru, Behind Rubis Petrol Station', 14, 30);
  doc.text('Tel: +254 185 218 251 | Email: sales@silaprecast.co.ke', 14, 35);

  // Right Column: Right-Aligned Quote Meta (Zero Overlap)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(primaryColor);
  doc.text('OFFICIAL QUOTE', 196, 19, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(40);
  doc.text(`Ref: #${invoiceNumber}`, 196, 25, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  doc.text(`Date: ${invoiceDate} | Validity: 30 Days`, 196, 30, { align: 'right' });
  doc.text('Web: silaprecast.co.ke', 196, 35, { align: 'right' });

  // Divider line
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.5);
  doc.line(14, 40, 196, 40);

  // Client Details Section
  let currentY = 48;
  const invoiceToX = 14;
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(primaryColor);
  doc.text('QUOTE ISSUED TO:', invoiceToX, currentY);
  currentY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(50);
  doc.text(`Client Name: ${clientInfo.clientName || 'Valued Customer'}`, invoiceToX, currentY);
  currentY += 5;

  const contact = clientInfo.clientContact || clientInfo.phone || clientInfo.contact || 'N/A';
  doc.text(`Contact: ${contact}`, invoiceToX, currentY);
  currentY += 5;

  const location = clientInfo.projectLocation || clientInfo.siteLocation || clientInfo.location;
  if (location) {
    doc.text(`Site Location: ${location}`, invoiceToX, currentY);
    currentY += 5;
  }

  doc.text(`System Specification: ${isTBeam ? 'Prestressed T-Beam System (Zero Formwork)' : 'Flat Precast Beam System (No Trappers · Fewer Props)'}`, invoiceToX, currentY);
  currentY += 5;

  const totalAreaDisplay = totals.totalArea ? totals.totalArea.toFixed(2) + ' sq.m' : (rooms.length + ' room(s)');
  doc.text(`Scope / Area: ${totalAreaDisplay} (${rooms.length} structural bay(s)/room(s))`, invoiceToX, currentY);
  currentY += 10;

  // Invoice Details Table
  autoTable(doc, {
    startY: currentY,
    head: [['Item Description', 'Quantity', 'Unit Rate (KES)', 'Total Amount (KES)']],
    body: [
      [
        isTBeam
          ? 'Precast Concrete T-Beams (Reinforced Heavy Duty)\nLength calculated with standard engineering bearing'
          : 'Precast Concrete Flat Beams (Standard Profile)\nLength calculated with standard engineering bearing',
        totals.totalInvoiceBeamLength.toFixed(2) + ' lm',
        BEAM_PRICE_PER_METER.toLocaleString() + ' / lm',
        beamsTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      ],
      [
        isTBeam
          ? 'Precast Hollow Concrete Blocks for T-Beams\nHigh-density lightweight infill blocks'
          : 'Precast Hollow Concrete Blocks (Standard 400x200x120mm)\nHigh-density lightweight infill blocks',
        totals.totalBlocks.toLocaleString() + ' pcs',
        BLOCK_PRICE.toLocaleString() + ' / pc',
        blocksTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      ]
    ],
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [9, 83, 136], textColor: 255, fontStyle: 'bold', halign: 'left' },
    styles: { fontSize: 9.5, cellPadding: 6 },
    columnStyles: {
      0: { cellWidth: 92 },
      1: { halign: 'center', cellWidth: 30 },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', fontStyle: 'bold', cellWidth: 30 }
    }
  });

  currentY = (doc as any).lastAutoTable.finalY + 8;

  // Side-by-side Tonnage (Left) + Grand Total (Right) Summary Boxes (Zero Overlap)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(215, 222, 230);
  doc.roundedRect(14, currentY, 96, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(9, 83, 136);
  doc.text('ESTIMATED LOAD WEIGHT (TONNAGE):', 18, currentY + 6.5);

  doc.setFontSize(12);
  doc.setTextColor(20, 22, 25);
  doc.text(`${totalTonnage.toFixed(2)} Tonnes`, 18, currentY + 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(95);
  doc.text(`Beams: ${beamsTonnage.toFixed(2)}t | Blocks: ${blocksTonnage.toFixed(2)}t`, 64, currentY + 13.5);

  // Grand Total Summary Box
  doc.setFillColor(245, 248, 252);
  doc.roundedRect(116, currentY, 80, 18, 2, 2, 'F');
  doc.setDrawColor(9, 83, 136);
  doc.setLineWidth(0.5);
  doc.roundedRect(116, currentY, 80, 18, 2, 2, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(9, 83, 136);
  doc.text('ESTIMATED TOTAL:', 192, currentY + 6.5, { align: 'right' });

  doc.setFontSize(12.5);
  doc.setTextColor(9, 83, 136);
  doc.text(`KES ${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 192, currentY + 14, { align: 'right' });

  currentY += 28;

  // Terms & Conditions
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(60);
  doc.text('TERMS & CONDITIONS:', 14, currentY);
  currentY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text('1. Validity: This quotation is valid for 30 calendar days from the date of issue.', 14, currentY);
  currentY += 4.5;
  doc.text('2. Materials Included: Quotation covers precast beams and infill hollow blocks specified above.', 14, currentY);
  currentY += 4.5;
  doc.text('3. Payment Terms: 50% deposit required prior to beam casting/preparation; balance payable before dispatch.', 14, currentY);
  currentY += 4.5;
  doc.text('4. Site Readiness: Offloading and ring beam level verification to be confirmed by the site supervisor.', 14, currentY);
  currentY += 8;

  // Footer bar
  doc.setFillColor(9, 83, 136);
  doc.rect(0, 287, 210, 10, 'F');
  doc.setFontSize(8);
  doc.setTextColor(255);
  doc.text('SILAPRECAST & ECOSLABS | Fast, Cost-Effective & Modern Precast Slab Solutions', 50, 293);

  const arrayBuffer = doc.output('arraybuffer');
  const buffer = Buffer.from(arrayBuffer);

  return {
    buffer,
    invoiceNumber,
    invoiceDate,
    totals: {
      totalArea: Number((totals.totalArea || 0).toFixed(2)),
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
      currency: 'KES'
    },
    rooms
  };
}

export async function generateQuotePdfBuffer(clientInfo: any, rooms: any[]): Promise<Buffer> {
  const result = await generateQuotePdfDetails(clientInfo, rooms);
  return result.buffer;
}
