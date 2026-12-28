import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import 'jspdf-autotable';
import {
    calculateProjectTotals,
    calcRoomBlocksAndBeams,
    calcBilledBlocks,
    FLAT_BEAM_WEIGHT_KG_PER_M,
    FLAT_BLOCK_WEIGHT_KG_PER_PC,
    TBEAM_WEIGHT_KG_PER_M,
    TBEAM_BLOCK_WEIGHT_KG_PER_PC,
    getBeamUnitWeightKg,
    getBlockUnitWeightKg,
} from './calculator';
import type { PromaxSettlementResult } from './promax-settlement';

export const addLogoToPdf = (doc: jsPDF, color: string) => {
    try {
        if (typeof window !== 'undefined') {
            const img = new window.Image();
            img.src = '/logo.png';
            doc.addImage(img, 'PNG', 14, 7, 16, 16);
        }
    } catch (e) {}
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(color);
    doc.text('SILAPRECAST & ECOSLABS', 33, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text('Precast Concrete Beam & Block Systems', 33, 19.2);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    doc.text('A better, simpler & cost-effective way to build.', 33, 24);
};

export const addPdfBackground = (doc: jsPDF) => {
    // Watermark is optional and background fill is omitted to prevent blank pages
};

export const generateQuotePdf = (data: {
    invoiceNumber: string;
    clientInfo: {
        clientName: string;
        projectName: string;
        projectLocation: string;
        clientContact: string;
        contactPerson: string;
    };
    totals: any;
    perRoomCalculations?: any[];
    discountType?: 'none' | 'percent' | 'amount';
    discountValue?: number;
    paymentMethods?: string[];
    customPaymentNotes?: string;
    clientChangeRequestNotes?: string;
    beamsAndBlocksOnly?: boolean;
    pricingRates?: {
        beamFlatRate?: number;
        beamTbeamRate?: number;
        blockFlatRate?: number;
        blockTbeamRate?: number;
        cementRate?: number;
        sandRate?: number;
        ballastRate?: number;
        brcRate?: number;
        propRate?: number;
    };
    partnerCompanyInfo?: {
        name?: string;
        phone?: string;
        email?: string;
        isPartner?: boolean;
        partnerProfitPercentage?: number;
    };
}) => {
    const {
        invoiceNumber,
        clientInfo,
        totals,
        perRoomCalculations = [],
        discountType = 'none',
        discountValue = 0,
        customPaymentNotes = '',
        clientChangeRequestNotes = '',
        beamsAndBlocksOnly = true,
        pricingRates = {},
        partnerCompanyInfo,
    } = data;

    const doc = new jsPDF();
    const primaryColor = '#095388';
    const darkInk = '#141619';
    const invoiceDate = new Date().toLocaleDateString('en-GB');

    const safeTotals = totals || {
        totalInvoiceBeamLength: 0,
        totalBlocks: 0,
        totalArea: 0,
    };

    const hb = safeTotals.hybridBreakdown;
    const isHybrid = Boolean(
        (safeTotals.isHybrid || safeTotals.beamType === 'hybrid') &&
            hb &&
            hb.tbeam &&
            hb.flat &&
            hb.tbeam.invoiceBeamLength > 0 &&
            hb.flat.invoiceBeamLength > 0
    );

    const isTBeam = !isHybrid && safeTotals.beamType === 'tbeam';
    const tbeamRate = pricingRates.beamTbeamRate ?? 1200;
    const tblockRate = pricingRates.blockTbeamRate ?? 100;
    const flatBeamRate = pricingRates.beamFlatRate ?? 520;
    const flatBlockRate = pricingRates.blockFlatRate ?? 85;

    const BEAM_PRICE_PER_METER =
        safeTotals.beamPrice !== undefined
            ? safeTotals.beamPrice
            : isTBeam
              ? tbeamRate
              : flatBeamRate;
    const BLOCK_PRICE =
        safeTotals.blockPrice !== undefined
            ? safeTotals.blockPrice
            : isTBeam
              ? tblockRate
              : flatBlockRate;

    const totalArea =
        safeTotals.totalArea ||
        (perRoomCalculations || []).reduce(
            (acc: number, r: any) => acc + ((r.length || r.room?.length || 0) * (r.width || r.room?.width || 0)),
            0
        );
    const brcRollsNeeded =
        safeTotals.brc?.rollsNeeded !== undefined
            ? safeTotals.brc.rollsNeeded
            : Math.ceil(totalArea / 115.2);

    const fmtMoney = (n: number) =>
        n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const tableRows: any[] = [];
    let precastTotal = 0;

    if (isHybrid) {
        const tbeamBeamsAmt = hb.tbeam.invoiceBeamLength * tbeamRate;
        const tbeamBlocksAmt = hb.tbeam.billedBlocks * tblockRate;
        const flatBeamsAmt = hb.flat.invoiceBeamLength * flatBeamRate;
        const flatBlocksAmt = hb.flat.billedBlocks * flatBlockRate;
        precastTotal = tbeamBeamsAmt + tbeamBlocksAmt + flatBeamsAmt + flatBlocksAmt;

        tableRows.push(
            [
                'Prestressed T-Beams (Heavy Duty / Balconies)',
                `${hb.tbeam.invoiceBeamLength.toFixed(2)} m`,
                fmtMoney(tbeamRate),
                fmtMoney(tbeamBeamsAmt),
            ],
            [
                'T-Beam Hollow Infill Blocks (150mm)',
                `${hb.tbeam.billedBlocks.toLocaleString()} pcs`,
                fmtMoney(tblockRate),
                fmtMoney(tbeamBlocksAmt),
            ],
            [
                'Prestressed Flat Beams (Standard Rooms)',
                `${hb.flat.invoiceBeamLength.toFixed(2)} m`,
                fmtMoney(flatBeamRate),
                fmtMoney(flatBeamsAmt),
            ],
            [
                'Flat Beam Hollow Infill Blocks (120mm)',
                `${hb.flat.billedBlocks.toLocaleString()} pcs`,
                fmtMoney(flatBlockRate),
                fmtMoney(flatBlocksAmt),
            ]
        );
    } else {
        const beamsSubtotal = (safeTotals.totalInvoiceBeamLength || 0) * BEAM_PRICE_PER_METER;
        const blocksSubtotal = (safeTotals.totalBlocks || 0) * BLOCK_PRICE;
        precastTotal = beamsSubtotal + blocksSubtotal;

        tableRows.push(
            [
                isTBeam ? 'Prestressed T-Beams (m)' : 'Prestressed Flat Beams (m)',
                `${(safeTotals.totalInvoiceBeamLength || 0).toFixed(2)} m`,
                fmtMoney(BEAM_PRICE_PER_METER),
                fmtMoney(beamsSubtotal),
            ],
            [
                isTBeam ? 'T-Beam Hollow Blocks 150mm (pcs)' : 'Flat Beam Hollow Blocks 120mm (pcs)',
                `${(safeTotals.totalBlocks || 0).toLocaleString()} pcs`,
                fmtMoney(BLOCK_PRICE),
                fmtMoney(blocksSubtotal),
            ]
        );
    }

    let extraMaterialsTotal = 0;
    if (!beamsAndBlocksOnly) {
        const cementQty = safeTotals.totalCementBags ?? safeTotals.cementBags ?? 0;
        const sandQty = safeTotals.totalSandTonnes ?? safeTotals.sandTonnes ?? 0;
        const ballastQty = safeTotals.totalBallastTonnes ?? safeTotals.ballastTonnes ?? 0;
        const propsQty = safeTotals.timber?.totalProps ?? safeTotals.propsCount ?? 0;

        const cementRate = pricingRates.cementRate ?? 800;
        const sandRate = pricingRates.sandRate ?? 3000;
        const ballastRate = pricingRates.ballastRate ?? 3200;
        const brcRate = pricingRates.brcRate ?? 25000;
        const propRate = pricingRates.propRate ?? 500;

        const cementAmt = cementQty * cementRate;
        const sandAmt = sandQty * sandRate;
        const ballastAmt = ballastQty * ballastRate;
        const brcAmt = brcRollsNeeded * brcRate;
        const propsAmt = propsQty * propRate;
        extraMaterialsTotal = cementAmt + sandAmt + ballastAmt + brcAmt + propsAmt;

        if (cementQty > 0) {
            tableRows.push(['Cement Bags (50kg)', `${cementQty} bags`, fmtMoney(cementRate), fmtMoney(cementAmt)]);
        }
        if (sandQty > 0) {
            tableRows.push(['River Sand (Tonnes)', `${Number(sandQty).toFixed(1)} t`, fmtMoney(sandRate), fmtMoney(sandAmt)]);
        }
        if (ballastQty > 0) {
            tableRows.push(['Ballast Aggregate (Tonnes)', `${Number(ballastQty).toFixed(1)} t`, fmtMoney(ballastRate), fmtMoney(ballastAmt)]);
        }
        if (brcRollsNeeded > 0) {
            tableRows.push(['BRC Mesh Rolls (A142)', `${brcRollsNeeded} rolls`, fmtMoney(brcRate), fmtMoney(brcAmt)]);
        }
        if (propsQty > 0) {
            tableRows.push(['Timber Support Props', `${propsQty} pcs`, fmtMoney(propRate), fmtMoney(propsAmt)]);
        }
    }

    const grossTotal = precastTotal + extraMaterialsTotal;

    let discountAmount = 0;
    if (discountType === 'percent' && discountValue > 0) {
        discountAmount = (grossTotal * discountValue) / 100;
    } else if (discountType === 'amount' && discountValue > 0) {
        discountAmount = discountValue;
    }
    const netGrandTotal = Math.max(0, grossTotal - discountAmount);

    const beamsTonnage =
        safeTotals.beamsTonnage !== undefined
            ? safeTotals.beamsTonnage
            : isHybrid
              ? (hb.tbeam.invoiceBeamLength * TBEAM_WEIGHT_KG_PER_M +
                    hb.flat.invoiceBeamLength * FLAT_BEAM_WEIGHT_KG_PER_M) /
                1000
              : ((safeTotals.totalInvoiceBeamLength || 0) * getBeamUnitWeightKg(isTBeam ? 'tbeam' : 'flat')) / 1000;
    const blocksTonnage =
        safeTotals.blocksTonnage !== undefined
            ? safeTotals.blocksTonnage
            : isHybrid
              ? (hb.tbeam.billedBlocks * TBEAM_BLOCK_WEIGHT_KG_PER_PC +
                    hb.flat.billedBlocks * FLAT_BLOCK_WEIGHT_KG_PER_PC) /
                1000
              : ((safeTotals.totalBlocks || 0) * getBlockUnitWeightKg(isTBeam ? 'tbeam' : 'flat')) / 1000;
    const approxTonnage =
        safeTotals.totalTonnage !== undefined
            ? safeTotals.totalTonnage
            : beamsTonnage + blocksTonnage;

    const isPartner = partnerCompanyInfo?.isPartner || false;

    // --- Header ---
    if (isPartner && partnerCompanyInfo?.name) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(primaryColor);
        doc.text(partnerCompanyInfo.name.toUpperCase(), 14, 15, { maxWidth: 100 });

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.text('Powered by SilaPrecast & EcoSlabs', 14, 21.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(primaryColor);
        doc.text('OFFICIAL QUOTE', 196, 14, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100);
        if (partnerCompanyInfo.phone) doc.text(`Tel: ${partnerCompanyInfo.phone}`, 196, 19.5, { align: 'right' });
        if (partnerCompanyInfo.email) doc.text(`Email: ${partnerCompanyInfo.email}`, 196, 24.5, { align: 'right' });
    } else {
        addLogoToPdf(doc, primaryColor);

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
    }

    doc.setDrawColor(220, 220, 220);
    doc.line(14, 31, 196, 31);

    const invoiceToX = 14;
    const shipToX = 110;
    const colWidth = 86;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(primaryColor);
    doc.text('QUOTE TO', invoiceToX, 39);
    doc.text('SITE & SPECIFICATION', shipToX, 39);

    const systemLabel = isHybrid
        ? 'Hybrid (T-Beams + Flat Beams)'
        : isTBeam
          ? 'Prestressed T-Beam System'
          : 'Prestressed Flat Beam System';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(50);

    const drawColLines = (x: number, startY: number, items: string[]) => {
        let y = startY;
        items.forEach((line) => {
            const wrapped = doc.splitTextToSize(line, colWidth);
            doc.text(wrapped, x, y);
            y += wrapped.length * 4.5 + 0.8;
        });
        return y;
    };

    const leftEndY = drawColLines(invoiceToX, 44.5, [
        `Client Name: ${clientInfo.clientName || 'N/A'}`,
        `Project Name: ${clientInfo.projectName || 'N/A'}`,
        `Contact: ${clientInfo.clientContact || 'N/A'}`,
        `Contact Person: ${clientInfo.contactPerson || 'N/A'}`,
    ]);

    const rightEndY = drawColLines(shipToX, 44.5, [
        `Site Location: ${clientInfo.projectLocation || 'N/A'}`,
        `System: ${systemLabel}`,
        `Total Slab Area: ${totalArea.toFixed(2)} sq.m`,
        `Quote No.: ${invoiceNumber} | Date: ${invoiceDate}`,
    ]);

    const tableStartY = Math.max(leftEndY, rightEndY) + 5;

    const tableOpts = {
        head: [['DESCRIPTION', 'QTY / MTRS', 'RATE (KES)', 'AMOUNT (KES)']],
        body: tableRows,
        startY: tableStartY,
        margin: { left: 14, right: 14 },
        theme: 'grid' as const,
        headStyles: { fillColor: [9, 83, 136] as [number, number, number], textColor: 255, fontStyle: 'bold' as const },
        styles: { fontSize: 9, cellPadding: 3.5, fontStyle: 'bold' as const, textColor: 30 },
        columnStyles: {
            0: { cellWidth: 88 },
            1: { halign: 'right' as const, cellWidth: 30 },
            2: { halign: 'right' as const, cellWidth: 30 },
            3: { halign: 'right' as const, cellWidth: 34 },
        },
    };

    if (typeof (doc as any).autoTable === 'function') {
        (doc as any).autoTable(tableOpts);
    } else if (typeof autoTable === 'function') {
        autoTable(doc, tableOpts);
    }

    let finalY = (doc as any).lastAutoTable?.finalY ?? tableStartY + 40;
    const totalsX = 148;
    const totalsValueX = 196;

    if (discountAmount > 0) {
        finalY += 8;
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80);
        doc.text('Subtotal:', totalsX, finalY, { align: 'right' });
        doc.text(`KES ${fmtMoney(grossTotal)}`, totalsValueX, finalY, { align: 'right' });

        finalY += 5.5;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(220, 38, 38);
        const discountLabel =
            discountType === 'percent' ? `Bargain Discount (${discountValue}%):` : 'Bargain Discount:';
        doc.text(discountLabel, totalsX, finalY, { align: 'right' });
        doc.text(`- KES ${fmtMoney(discountAmount)}`, totalsValueX, finalY, { align: 'right' });
    }

    // Side-by-side Prominent Total Estimated Tonnage & Balance Due Boxes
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
    doc.text(`${approxTonnage.toFixed(2)} Tonnes`, 18, finalY + 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 96, 108);
    doc.text(
        `Beams: ${beamsTonnage.toFixed(2)} t   |   Blocks: ${blocksTonnage.toFixed(2)} t`,
        18,
        finalY + 16.8
    );

    // Right Box: Balance Due
    doc.setFillColor(9, 83, 136);
    doc.roundedRect(104, finalY, 92, 19, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(210, 230, 245);
    doc.text(
        beamsAndBlocksOnly ? 'BALANCE DUE (BEAMS & BLOCKS)' : 'ESTIMATED MATERIALS TOTAL',
        192,
        finalY + 6,
        { align: 'right' }
    );
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(`KES ${fmtMoney(netGrandTotal)}`, 192, finalY + 14, { align: 'right' });

    finalY += 26;
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor('#D32F2F');
    doc.text('NB: Transportation of all materials is to be paid for by the customer.', 14, finalY);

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

    if (beamsAndBlocksOnly) {
        printNote(
            `1. Scope: This quotation covers Precast Beams and Hollow Infill Blocks only. Cement, sand, ballast, timber props, and BRC mesh (est. ${brcRollsNeeded} roll(s) of 48m x 2.4m) are excluded.`
        );
    } else {
        printNote(
            '1. Scope: Estimated supply costs for cement, sand, ballast, BRC mesh, and support props have been included alongside Precast Beams & Blocks.'
        );
    }
    printNote('2. Payment: All payments for beams and blocks are to be made to PROMAX KENYA LTD.');
    printNote(
        '3. Terms of Payment: A 50% deposit must be made by the client before materials are processed, and the remaining 50% balance before materials are dispatched.'
    );

    if (customPaymentNotes) {
        printNote(`4. Payment Note: ${customPaymentNotes}`);
    }

    printNote(`${customPaymentNotes ? '5' : '4'}. Installation Support: We provide a qualified technician paid by the client.`);

    if (isPartner) {
        notesY += 2;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(primaryColor);
        doc.text('Powered by SilaPrecast & EcoSlabs', 14, notesY + 2);
        notesY += 7;
    }

    if (clientChangeRequestNotes) {
        notesY += 2;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(primaryColor);
        doc.text('SPECIAL AGREEMENT / REVISION NOTES:', 14, notesY);
        notesY += 4.5;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50);
        const revLines = doc.splitTextToSize(clientChangeRequestNotes, 182);
        doc.text(revLines, 14, notesY);
    }

    addPdfBackground(doc);

    const safeProjectSlug = (clientInfo.projectName || invoiceNumber)
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    const pdfFileName =
        isPartner && partnerCompanyInfo?.name
            ? `${partnerCompanyInfo.name.replace(/[^a-zA-Z0-9_-]/g, '_')}-Quote-${safeProjectSlug}.pdf`
            : `SilaPrecast-Quote-${safeProjectSlug}.pdf`;

    try {
        const blob = doc.output('blob');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfFileName;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            if (document.body.contains(a)) {
                document.body.removeChild(a);
            }
            URL.revokeObjectURL(url);
        }, 1500);
    } catch (blobErr) {
        console.warn('Blob download failed, trying doc.save:', blobErr);
        try {
            doc.save(pdfFileName);
        } catch (saveErr) {
            console.error('All PDF download methods failed:', saveErr);
            throw saveErr;
        }
    }
    return true;
};

export const generatePromaxPdf = (data: {
    clientInfo: {
        projectName: string;
        projectLocation: string;
        clientName?: string;
        beamType?: string;
    };
    totals: any;
    perRoomCalculations: any[];
}) => {
    const { clientInfo, totals, perRoomCalculations } = data;
    const doc = new jsPDF();
    const primaryColor = '#0f172a';

    addPdfBackground(doc);
    addLogoToPdf(doc, primaryColor);
    const reportDate = new Date().toLocaleDateString('en-GB');
    const reportNumber = `PROMAX-${String(Date.now()).slice(-6)}`;

    const tbeamAggregates = new Map<number, { count: number; rooms: string[] }>();
    const flatAggregates = new Map<number, { count: number; rooms: string[] }>();

    interface RoomRowRecord {
        roomName: string;
        sys: 'tbeam' | 'flat';
        spanText: string;
        cutLenText: string;
        beamQtyText: string;
        totalLmText: string;
        blocksText: string;
    }

    const roomRowsData: RoomRowRecord[] = [];
    let tbeamTotalPcs = 0;
    let tbeamTotalMeters = 0;
    let tbeamRawBlocks = 0;
    let flatTotalPcs = 0;
    let flatTotalMeters = 0;
    let flatRawBlocks = 0;

    (perRoomCalculations || []).forEach((p: any) => {
        const calcs = p.roomCalcs || p;
        const roomObj = p.room || p;
        const roomName = roomObj.name || calcs.name || p.name || 'Room';
        const lengthM = roomObj.length || calcs.length || 0;
        const widthM = roomObj.width || calcs.width || 0;
        const spanText = lengthM && widthM ? `${lengthM.toFixed(2)}m x ${widthM.toFixed(2)}m` : 'N/A';

        const roomSys: 'tbeam' | 'flat' =
            p.roomBeamType === 'tbeam' ||
            roomObj.beamType === 'tbeam' ||
            calcs.beamType === 'tbeam' ||
            (!p.roomBeamType && !roomObj.beamType && !calcs.beamType && clientInfo.beamType === 'tbeam')
                ? 'tbeam'
                : 'flat';

        const aggMap = roomSys === 'tbeam' ? tbeamAggregates : flatAggregates;
        const multiplier = calcs.beamMultiplier || 1;

        let roomBeamLen =
            calcs.individualBeamLength || (lengthM && widthM ? Math.min(lengthM, widthM) + 0.2 : 0);
        let roomBeamQty = calcs.actualBeamCount || calcs.invoiceBeamCount || 0;
        let roomTotalLm = 0;
        const roomBlocks = Math.ceil(calcs.totalBlocks || 0);

        if (calcs.beamSchedule && Array.isArray(calcs.beamSchedule) && calcs.beamSchedule.length > 0) {
            calcs.beamSchedule.forEach((b: any) => {
                const len = b.beamLength || b.length || 0;
                if (len > 0) {
                    const roundedLen = Math.round(len * 100) / 100;
                    const existing = aggMap.get(roundedLen) || { count: 0, rooms: [] };
                    existing.count += 1;
                    if (!existing.rooms.includes(roomName)) existing.rooms.push(roomName);
                    aggMap.set(roundedLen, existing);
                    roomTotalLm += roundedLen;
                }
            });
            roomBeamQty = calcs.beamSchedule.length;
        } else if (calcs.effectiveBeams && Array.isArray(calcs.effectiveBeams) && calcs.effectiveBeams.length > 0) {
            let qtySum = 0;
            calcs.effectiveBeams.forEach((b: any) => {
                const len = b.length || b.invoiceLength || 0;
                const count = b.count || 0;
                if (len > 0 && count > 0) {
                    const roundedLen = Math.round(len * 100) / 100;
                    const existing = aggMap.get(roundedLen) || { count: 0, rooms: [] };
                    existing.count += count;
                    if (!existing.rooms.includes(roomName)) existing.rooms.push(roomName);
                    aggMap.set(roundedLen, existing);
                    qtySum += count;
                    roomTotalLm += roundedLen * count;
                }
            });
            if (qtySum > 0) roomBeamQty = qtySum;
        } else if (roomBeamLen > 0 && roomBeamQty > 0) {
            const roundedLen = Math.round(roomBeamLen * 100) / 100;
            const existing = aggMap.get(roundedLen) || { count: 0, rooms: [] };
            existing.count += roomBeamQty;
            if (!existing.rooms.includes(roomName)) existing.rooms.push(roomName);
            aggMap.set(roundedLen, existing);
            roomTotalLm = roundedLen * roomBeamQty;
        }

        if (roomSys === 'tbeam') {
            tbeamTotalPcs += roomBeamQty;
            tbeamTotalMeters += roomTotalLm;
            tbeamRawBlocks += roomBlocks;
        } else {
            flatTotalPcs += roomBeamQty;
            flatTotalMeters += roomTotalLm;
            flatRawBlocks += roomBlocks;
        }

        roomRowsData.push({
            roomName,
            sys: roomSys,
            spanText,
            cutLenText: roomBeamLen > 0 ? `${roomBeamLen.toFixed(2)} m` : 'N/A',
            beamQtyText: multiplier > 1 ? `${roomBeamQty} pcs (${multiplier}x)` : `${roomBeamQty} pcs`,
            totalLmText: roomTotalLm > 0 ? `${roomTotalLm.toFixed(2)} m` : 'N/A',
            blocksText: `${roomBlocks} pcs`,
        });
    });

    const isHybrid = tbeamTotalPcs > 0 && flatTotalPcs > 0;
    const isSingleTBeam = !isHybrid && (tbeamTotalPcs > 0 || clientInfo.beamType === 'tbeam');
    const grandTotalBeamsPcs = tbeamTotalPcs + flatTotalPcs;
    const grandTotalBeamMeters = tbeamTotalMeters + flatTotalMeters;
    const grandRawBlocks = tbeamRawBlocks + flatRawBlocks;

    const hb = totals?.hybridBreakdown;
    const tbeamDeliveredBlocks =
        isHybrid
            ? Math.ceil(hb?.tbeam?.billedBlocks ?? calcBilledBlocks(tbeamRawBlocks))
            : isSingleTBeam
              ? Math.ceil(totals?.totalBlocks ?? calcBilledBlocks(grandRawBlocks))
              : 0;
    const flatDeliveredBlocks =
        isHybrid
            ? Math.ceil(hb?.flat?.billedBlocks ?? calcBilledBlocks(flatRawBlocks))
            : !isSingleTBeam
              ? Math.ceil(totals?.totalBlocks ?? calcBilledBlocks(grandRawBlocks))
              : 0;

    const tbeamReserveBlocks = Math.max(0, tbeamDeliveredBlocks - tbeamRawBlocks);
    const flatReserveBlocks = Math.max(0, flatDeliveredBlocks - flatRawBlocks);
    const totalBlocksCount = isHybrid
        ? tbeamDeliveredBlocks + flatDeliveredBlocks
        : Math.ceil(totals?.totalBlocks || calcBilledBlocks(grandRawBlocks) || 0);
    const addedAllowanceBlocks = Math.max(0, totalBlocksCount - grandRawBlocks);

    const beamSysLabel = isHybrid
        ? 'Hybrid System (T-Beams + Flat Beams)'
        : isSingleTBeam
          ? 'T-Beam System (Heavy Duty)'
          : 'Flat Beam System';

    doc.setFontSize(9.5);
    doc.setTextColor(100);
    doc.text('PROMAX MANUFACTURING ORDER', 196, 14, { align: 'right' });
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text(`#${reportNumber}`, 196, 21, { align: 'right' });
    doc.setDrawColor(220, 220, 220);
    doc.line(14, 30, 196, 30);

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text('PROJECT INFO:', 14, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(50);
    doc.text(`Project Name: ${clientInfo.projectName || 'N/A'}`, 14, 48);
    doc.text(`Client Name: ${clientInfo.clientName || 'N/A'}`, 14, 53);
    doc.text(`Site Location: ${clientInfo.projectLocation || 'N/A'}`, 14, 58);
    doc.text(`Specification: ${beamSysLabel}`, 118, 48);
    doc.text(`Order Date: ${reportDate}`, 118, 53);

    // --- SECTION 1: FACTORY BEAM CUTTING & CASTING SCHEDULE ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryColor);
    doc.text('SECTION 1: FACTORY BEAM CUTTING & CASTING SCHEDULE (AGGREGATED)', 14, 67);

    const factoryBeamColumn = ['ITEM DESCRIPTION', 'CUT LENGTH', 'QTY REQUIRED', 'TOTAL LINEAR METERS'];
    const factoryBeamRows: any[] = [];

    const appendAggRows = (
        map: Map<number, { count: number; rooms: string[] }>,
        label: string
    ) => {
        const sorted = Array.from(map.keys()).sort((a, b) => b - a);
        sorted.forEach((len) => {
            const item = map.get(len);
            if (!item) return;
            factoryBeamRows.push([
                label,
                `${len.toFixed(2)} m`,
                `${item.count} pcs`,
                `${(len * item.count).toFixed(2)} m`,
            ]);
        });
    };

    if (isHybrid) {
        appendAggRows(tbeamAggregates, 'Prestressed T-Beam (Heavy Duty)');
        factoryBeamRows.push([
            { content: 'SUBTOTAL: PRESTRESSED T-BEAMS', styles: { fontStyle: 'bold', fillColor: [238, 245, 250] } },
            { content: '—', styles: { fontStyle: 'bold', halign: 'center', fillColor: [238, 245, 250] } },
            { content: `${tbeamTotalPcs} pcs`, styles: { fontStyle: 'bold', halign: 'center', fillColor: [238, 245, 250] } },
            { content: `${tbeamTotalMeters.toFixed(2)} m`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [238, 245, 250] } },
        ]);
        appendAggRows(flatAggregates, 'Prestressed Flat Beam');
        factoryBeamRows.push([
            { content: 'SUBTOTAL: PRESTRESSED FLAT BEAMS', styles: { fontStyle: 'bold', fillColor: [246, 245, 242] } },
            { content: '—', styles: { fontStyle: 'bold', halign: 'center', fillColor: [246, 245, 242] } },
            { content: `${flatTotalPcs} pcs`, styles: { fontStyle: 'bold', halign: 'center', fillColor: [246, 245, 242] } },
            { content: `${flatTotalMeters.toFixed(2)} m`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [246, 245, 242] } },
        ]);
    } else if (isSingleTBeam) {
        appendAggRows(tbeamAggregates, 'Prestressed T-Beam (Heavy Duty)');
    } else {
        appendAggRows(flatAggregates, 'Prestressed Flat Beam');
    }

    factoryBeamRows.push([
        { content: 'GRAND TOTAL FACTORY BEAMS', styles: { fontStyle: 'bold', fillColor: [226, 232, 240] } },
        { content: 'All Cut Sizes Combined', styles: { fontStyle: 'bold', halign: 'center', fillColor: [226, 232, 240] } },
        { content: `${grandTotalBeamsPcs} pcs`, styles: { fontStyle: 'bold', halign: 'center', fillColor: [226, 232, 240] } },
        { content: `${grandTotalBeamMeters.toFixed(2)} m`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [226, 232, 240] } },
    ]);

    autoTable(doc, {
        head: [factoryBeamColumn],
        body: factoryBeamRows,
        startY: 71,
        theme: 'grid',
        headStyles: { fillColor: primaryColor, textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        columnStyles: {
            1: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'right' },
        },
    });

    let currentY = (doc as any).lastAutoTable.finalY + 9;
    if (currentY > 235) {
        doc.addPage();
        currentY = 18;
    }

    // --- SECTION 2: ROOM-BY-ROOM ALLOCATION BREAKDOWN ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryColor);
    doc.text('SECTION 2: ROOM-BY-ROOM BEAM & BLOCK ALLOCATION BREAKDOWN', 14, currentY);

    const roomColumn = isHybrid
        ? ['ROOM / SLAB AREA', 'SYSTEM', 'SPAN', 'CUT LEN', 'BEAM QTY', 'TOTAL LM', 'BLOCKS']
        : ['ROOM / SLAB AREA', 'ROOM SPAN', 'BEAM CUT LENGTH', 'BEAM QTY', 'TOTAL BEAM LM', 'HOLLOW BLOCKS'];

    const roomBreakdownRows: any[] = roomRowsData.map((r) =>
        isHybrid
            ? [r.roomName, r.sys === 'tbeam' ? 'T-Beam' : 'Flat', r.spanText, r.cutLenText, r.beamQtyText, r.totalLmText, r.blocksText]
            : [r.roomName, r.spanText, r.cutLenText, r.beamQtyText, r.totalLmText, r.blocksText]
    );

    if (isHybrid) {
        if (tbeamReserveBlocks > 0) {
            roomBreakdownRows.push([
                'Breakage & Handling Reserve (150mm T-Beam Blocks)',
                'T-Beam',
                '—',
                '—',
                '—',
                '—',
                `+${tbeamReserveBlocks} pcs`,
            ]);
        }
        if (flatReserveBlocks > 0) {
            roomBreakdownRows.push([
                'Breakage & Handling Reserve (120mm Flat Blocks)',
                'Flat',
                '—',
                '—',
                '—',
                '—',
                `+${flatReserveBlocks} pcs`,
            ]);
        }
        roomBreakdownRows.push([
            { content: 'TOTAL TO LOAD & DELIVER ON TRUCK', styles: { fontStyle: 'bold' } },
            { content: 'Hybrid', styles: { fontStyle: 'bold', halign: 'center' } },
            { content: 'All Zones', styles: { fontStyle: 'bold', halign: 'center' } },
            { content: '—', styles: { halign: 'center' } },
            { content: `${grandTotalBeamsPcs} pcs`, styles: { fontStyle: 'bold', halign: 'center' } },
            { content: `${grandTotalBeamMeters.toFixed(2)} m`, styles: { fontStyle: 'bold', halign: 'right' } },
            { content: `${totalBlocksCount.toLocaleString()} pcs`, styles: { fontStyle: 'bold', halign: 'right' } },
        ]);
    } else {
        if (addedAllowanceBlocks > 0) {
            roomBreakdownRows.push([
                'Site Breakage & Handling Allowance (Delivered Reserve)',
                '—',
                '—',
                '—',
                '—',
                `+${addedAllowanceBlocks} pcs`,
            ]);
        }
        roomBreakdownRows.push([
            { content: 'TOTAL TO LOAD & DELIVER ON TRUCK', styles: { fontStyle: 'bold' } },
            { content: 'Full Delivered Count', styles: { fontStyle: 'bold' } },
            { content: '—', styles: { halign: 'center' } },
            { content: `${grandTotalBeamsPcs} pcs`, styles: { fontStyle: 'bold', halign: 'center' } },
            { content: `${grandTotalBeamMeters.toFixed(2)} m`, styles: { fontStyle: 'bold', halign: 'right' } },
            { content: `${totalBlocksCount.toLocaleString()} pcs`, styles: { fontStyle: 'bold', halign: 'right' } },
        ]);
    }

    autoTable(doc, {
        head: [roomColumn],
        body: roomBreakdownRows,
        startY: currentY + 4,
        theme: 'grid',
        headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8, cellPadding: 2.2 },
        columnStyles: isHybrid
            ? {
                  1: { halign: 'center' },
                  2: { halign: 'center' },
                  3: { halign: 'center' },
                  4: { halign: 'center' },
                  5: { halign: 'right' },
                  6: { halign: 'right' },
              }
            : {
                  1: { halign: 'center' },
                  2: { halign: 'center' },
                  3: { halign: 'center' },
                  4: { halign: 'right' },
                  5: { halign: 'right' },
              },
    });

    currentY = (doc as any).lastAutoTable.finalY + 10;
    // Prevent orphaned Section 3 heading at bottom of page
    if (currentY > 220) {
        doc.addPage();
        currentY = 18;
    }

    // --- SECTION 3: INFILL BLOCK & LOAD WEIGHT SUMMARY ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryColor);
    doc.text('SECTION 3: INFILL BLOCK & FACTORY LOAD SUMMARY', 14, currentY);

    const blockColumn = ['MATERIAL DESCRIPTION', 'SPECIFICATION', 'TOTAL QTY REQUIRED', 'UNIT'];
    const blockRows: any[] = [];

    if (isHybrid) {
        blockRows.push(
            [
                'T-Beam Hollow Blocks (150mm)',
                `For T-Beam zones (${tbeamRawBlocks.toLocaleString()} net + ${tbeamReserveBlocks} breakage reserve)`,
                tbeamDeliveredBlocks.toLocaleString(),
                'pcs',
            ],
            [
                'Flat Beam Hollow Blocks (120mm)',
                `For Flat Beam zones (${flatRawBlocks.toLocaleString()} net + ${flatReserveBlocks} breakage reserve)`,
                flatDeliveredBlocks.toLocaleString(),
                'pcs',
            ],
            [
                { content: 'TOTAL HOLLOW BLOCKS TO DISPATCH', styles: { fontStyle: 'bold' } },
                { content: 'Combined 150mm + 120mm Delivered Count', styles: { fontStyle: 'bold' } },
                { content: totalBlocksCount.toLocaleString(), styles: { fontStyle: 'bold', halign: 'center' } },
                { content: 'pcs', styles: { fontStyle: 'bold', halign: 'center' } },
            ]
        );
    } else {
        const blockSpecTitle = isSingleTBeam
            ? 'T-Beam Hollow Blocks (150mm)'
            : 'Flat Beam Hollow Blocks (120mm)';
        blockRows.push([
            blockSpecTitle,
            addedAllowanceBlocks > 0
                ? `Structural Infill Block (${grandRawBlocks.toLocaleString()} net + ${addedAllowanceBlocks} breakage & handling reserve)`
                : 'Standard Structural Precast Infill Block',
            totalBlocksCount.toLocaleString(),
            'pcs',
        ]);
    }

    autoTable(doc, {
        head: [blockColumn],
        body: blockRows,
        startY: currentY + 4,
        theme: 'grid',
        headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        columnStyles: {
            2: { halign: 'center', fontStyle: 'bold' },
            3: { halign: 'center' },
        },
    });

    const actualBeamsTonnes = isHybrid
        ? (tbeamTotalMeters * TBEAM_WEIGHT_KG_PER_M + flatTotalMeters * FLAT_BEAM_WEIGHT_KG_PER_M) / 1000
        : (grandTotalBeamMeters * (isSingleTBeam ? TBEAM_WEIGHT_KG_PER_M : FLAT_BEAM_WEIGHT_KG_PER_M)) / 1000;
    const deliveredBlocksTonnes = isHybrid
        ? (tbeamDeliveredBlocks * TBEAM_BLOCK_WEIGHT_KG_PER_PC + flatDeliveredBlocks * FLAT_BLOCK_WEIGHT_KG_PER_PC) / 1000
        : (totalBlocksCount * (isSingleTBeam ? TBEAM_BLOCK_WEIGHT_KG_PER_PC : FLAT_BLOCK_WEIGHT_KG_PER_PC)) / 1000;
    const actualLoadTonnes = actualBeamsTonnes + deliveredBlocksTonnes;

    let finalY = (doc as any).lastAutoTable.finalY + 8;
    if (finalY > 245) {
        doc.addPage();
        finalY = 18;
    }

    // Actual Factory Truck Load Box
    doc.setFillColor(246, 245, 242);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, finalY, 182, 13, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(primaryColor);
    doc.text(
        `ACTUAL FACTORY LOAD WEIGHT: ~${actualLoadTonnes.toFixed(2)} Tonnes`,
        18,
        finalY + 5.5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(70);
    const loadDetailText = isHybrid
        ? `Beams (T-Beam ${tbeamTotalMeters.toFixed(1)}m @ ${TBEAM_WEIGHT_KG_PER_M}kg/m + Flat ${flatTotalMeters.toFixed(1)}m @ ${FLAT_BEAM_WEIGHT_KG_PER_M}kg/m): ${actualBeamsTonnes.toFixed(2)}t | Blocks: ${deliveredBlocksTonnes.toFixed(2)}t`
        : `Actual Cast Beams (${grandTotalBeamMeters.toFixed(2)}m @ ${isSingleTBeam ? TBEAM_WEIGHT_KG_PER_M : FLAT_BEAM_WEIGHT_KG_PER_M} kg/m): ${actualBeamsTonnes.toFixed(2)} t   |   Delivered Blocks (${totalBlocksCount.toLocaleString()} pcs @ ${isSingleTBeam ? TBEAM_BLOCK_WEIGHT_KG_PER_PC : FLAT_BLOCK_WEIGHT_KG_PER_PC} kg/pc): ${deliveredBlocksTonnes.toFixed(2)} t`;
    doc.text(
        loadDetailText,
        18,
        finalY + 10.5
    );

    finalY += 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(primaryColor);
    doc.text('PRODUCTION & DISPATCH AUTHORIZATION NOTES:', 14, finalY);
    finalY += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60);
    doc.text('• Manufactured with 50N/mm² high-strength concrete & high-tensile steel wire strands to SilaPrecast standards.', 14, finalY);
    finalY += 4.8;
    doc.text('• Verify clear spans and beam type (T-Beam vs Flat Beam) per zone before dispatch loading.', 14, finalY);
    finalY += 4.8;
    doc.text('• Load dispatch trucks grouped by system and room allocation for straightforward site offloading.', 14, finalY);
    finalY += 5.2;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(180, 20, 20);
    doc.text(
        `• CRITICAL DISPATCH INSTRUCTION: All breakage reserve blocks (+${addedAllowanceBlocks} pcs) MUST be loaded onto the truck and delivered to site. Total delivery count: ${totalBlocksCount.toLocaleString()} blocks.`,
        14,
        finalY,
        { maxWidth: 182 }
    );

    const safeSlug = (clientInfo.projectName || reportNumber)
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    doc.save(`PROMAX-Order-${safeSlug}.pdf`);
    return true;
};

export const generateProfitRequestPdf = (data: {
    clientInfo: {
        projectName: string;
        projectLocation: string;
        clientName: string;
    };
    totals: {
        beamProfit: number;
        blockCommission: number;
        totalProfit: number;
        totalBeams: number;
        totalBlocks: number;
    };
}) => {
    const { clientInfo, totals } = data;
    const doc = new jsPDF();
    const primaryColor = '#0f172a';
    
    addPdfBackground(doc);
    addLogoToPdf(doc, primaryColor);
    const reportDate = new Date().toLocaleDateString('en-GB');
    const reqNumber = `PRF-${String(Date.now()).slice(-6)}`;

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text('PROFIT FACILITATION REQUEST', 196, 14, { align: 'right' });
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text(`#${reqNumber}`, 196, 21, { align: 'right' });
    doc.setDrawColor(220, 220, 220);
    doc.line(14, 30, 196, 30);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text('PROJECT DETAILS:', 14, 50);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50);
    doc.text(`Client: ${clientInfo.clientName || 'N/A'}`, 14, 56);
    doc.text(`Project: ${clientInfo.projectName || 'N/A'}`, 14, 61);
    doc.text(`Location: ${clientInfo.projectLocation || 'N/A'}`, 14, 66);
    doc.text(`Date Generated: ${reportDate}`, 14, 71);

    const tableColumn = ['PROFIT CATEGORY', 'QUANTITY / VOLUME', 'PROFIT RATE', 'TOTAL PROFIT (KSH)'];
    const tableRows = [
        ['Beam Profit Share', `${(totals.totalBeams || 0).toFixed(2)} LM`, 'KSh 150 / LM', `Ksh ${totals.beamProfit.toLocaleString()}`],
        ['Block Commission', `${totals.totalBlocks || 0} pcs`, 'KSh 5 / pcs', `Ksh ${totals.blockCommission.toLocaleString()}`],
    ];

    autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 81,
        theme: 'striped',
        headStyles: { fillColor: primaryColor, textColor: 255 },
        styles: { fontSize: 10 },
        columnStyles: {
            1: { halign: 'center' },
            2: { halign: 'right' },
            3: { halign: 'right' },
        }
    });

    let finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(primaryColor);
    doc.text('TOTAL REQUESTED PROFIT:', 120, finalY, { align: 'right' });
    doc.text(`Ksh ${totals.totalProfit.toLocaleString()}`, 196, finalY, { align: 'right' });

    doc.save(`Profit-Facilitation-${reqNumber}.pdf`);
    return true;
};

export const generateMaterialSchedulePdf = (data: {
    clientInfo: {
        projectName: string;
        projectLocation: string;
        clientName: string;
    };
    rooms: any[];
    settings: any;
}) => {
    const { clientInfo, rooms, settings } = data;
    const doc = new jsPDF();
    const primaryColor = '#0f172a';
    
    addPdfBackground(doc);
    addLogoToPdf(doc, primaryColor);
    const reportDate = new Date().toLocaleDateString('en-GB');

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text('SITE MATERIAL SCHEDULE', 196, 14, { align: 'right' });
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text(`SCHEDULE-${String(Date.now()).slice(-6)}`, 196, 21, { align: 'right' });
    doc.setDrawColor(220, 220, 220);
    doc.line(14, 30, 196, 30);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text('SITE DETAILS:', 14, 50);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50);
    doc.text(`Client: ${clientInfo.clientName || 'N/A'}`, 14, 56);
    doc.text(`Project: ${clientInfo.projectName || 'N/A'}`, 14, 61);
    doc.text(`Location: ${clientInfo.projectLocation || 'N/A'}`, 14, 66);
    doc.text(`Date: ${reportDate}`, 14, 71);

    const tableColumn = ['ROOM / AREA', 'SPAN (M)', 'BEAMS (INVOICE)', 'ACTUAL BEAMS', 'BLOCKS (PCS)'];
    const tableRows: any[] = [];

    rooms.forEach((r: any) => {
        const roomBeamType = r.beamType || settings.beamType || 'flat';
        const roomSettings = {
            ...settings,
            beamType: roomBeamType,
            singleBeamsOnly: Boolean(r.singleBeamOnly || settings.singleBeamsOnly || settings.forceSingleBeams),
            noDoubleOnBalconies: settings.noDoubleOnBalconies !== false,
        };
        const activeBeamPrice = roomBeamType === 'tbeam' ? (settings.beamTbeamRate || 1200) : (settings.beamFlatRate || 520);
        const roomCalcs = calcRoomBlocksAndBeams(r.length, r.width, roomSettings, activeBeamPrice, r.name, true, r.trapezium);
        const spanText = r.trapezium
            ? `${r.trapezium.startSpan}m → ${r.trapezium.endSpan}m (run ${r.trapezium.runLength}m)`
            : `${r.length} x ${r.width}`;
        tableRows.push([
            r.name,
            spanText,
            roomCalcs.invoiceBeamCount,
            roomCalcs.actualBeamCount,
            roomCalcs.totalBlocks
        ]);
    });

    autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 81,
        theme: 'grid',
        headStyles: { fillColor: primaryColor, textColor: 255 },
        styles: { fontSize: 9 },
        columnStyles: {
            1: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'center' },
            4: { halign: 'right' },
        }
    });

    doc.save(`Material-Schedule-${clientInfo.projectName || 'Site'}.pdf`);
    return true;
};

export const generateTechnicalLayoutPdf = (data: {
    clientInfo: {
        projectName: string;
        projectLocation: string;
        clientName?: string;
        beamType?: string;
    };
    perRoomCalculations: any[];
    action?: 'download' | 'print';
}) => {
    const { clientInfo, perRoomCalculations, action = 'download' } = data;
    const doc = new jsPDF();
    const primaryColor = '#0f172a'; // Slate-900

    addPdfBackground(doc);
    addLogoToPdf(doc, primaryColor);
    const reportDate = new Date().toLocaleDateString('en-GB');
    const reportNumber = `LAYOUT-${String(Date.now()).slice(-6)}`;
    const beamSysLabel = clientInfo.beamType === 'tbeam' ? 'T-Beam System' : 'Flat Beam System';

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text('SITE BEAM PLACEMENT PLAN', 196, 14, { align: 'right' });
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text(`#${reportNumber}`, 196, 21, { align: 'right' });
    doc.setDrawColor(220, 220, 220);
    doc.line(14, 30, 196, 30);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(50);
    doc.text(`Project: ${clientInfo.projectName || 'N/A'}`, 14, 38);
    doc.text(`Location: ${clientInfo.projectLocation || 'N/A'}`, 14, 43);
    doc.text(`System: ${beamSysLabel}`, 135, 38);
    doc.text(`Date: ${reportDate}`, 135, 43);

    // Clean 2-column grid of proportional room placement diagrams (no totals, no linear metres, no prices)
    const cardW = 88;
    const cardH = 66;
    const gapX = 6;
    const gapY = 7;
    let startY = 50;

    (perRoomCalculations || []).forEach((p: any, idx: number) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        let cardX = 14 + col * (cardW + gapX);
        let cardY = startY + row * (cardH + gapY);

        if (cardY + cardH > 276) {
            doc.addPage();
            addPdfBackground(doc);
            addLogoToPdf(doc, primaryColor);
            startY = 38 - row * (cardH + gapY);
            cardY = startY + row * (cardH + gapY);
        }

        const calcs = p.roomCalcs || p;
        const roomObj = p.room || p;
        const roomName = String(roomObj.name || calcs.name || p.name || `Room ${idx + 1}`);
        const lengthM = Number(roomObj.length || calcs.length || 0);
        const widthM = Number(roomObj.width || calcs.width || 0);
        const isBalcony = /balcony|verand|veland/i.test(roomName);
        const shorter = Math.min(lengthM, widthM);
        const longer = Math.max(lengthM, widthM);
        const clearBeamLen = isBalcony ? longer : shorter;
        const beamCutLen = Number(calcs.individualBeamLength || (clearBeamLen > 0 ? clearBeamLen + 0.2 : 0));
        const totalBeamPcs = Number(calcs.layout?.beamCount ?? calcs.actualBeamCount ?? 0);
        const isDoubleTBeam =
            (clientInfo.beamType === 'tbeam' || calcs.beamType === 'tbeam') &&
            (calcs.beamMultiplier === 2 ||
                (totalBeamPcs >= 4 && totalBeamPcs % 2 === 0 && totalBeamPcs * 0.55 > Math.max(lengthM, widthM) * 1.35));
        const beamPositions = isDoubleTBeam ? Math.max(1, Math.round(totalBeamPcs / 2)) : totalBeamPcs;
        const blocksPerRow = Math.max(1, Math.ceil(Number(calcs.layout?.blocksPerRow || clearBeamLen / 0.25)));

        // Modern Card container with subtle top accent strip
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.35);
        doc.roundedRect(cardX, cardY, cardW, cardH, 2.5, 2.5, 'FD');

        // Header bar accent
        doc.setFillColor(241, 245, 249);
        doc.roundedRect(cardX + 0.5, cardY + 0.5, cardW - 1, 9.5, 2, 2, 'F');
        doc.setFillColor(9, 83, 136);
        doc.rect(cardX + 0.5, cardY + 9.2, cardW - 1, 0.5, 'F');

        // Room title & dimensions
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(15, 23, 42);
        doc.text(roomName.slice(0, 24), cardX + 4, cardY + 6.3);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(9, 83, 136);
        doc.text(`${widthM.toFixed(2)}m x ${lengthM.toFixed(2)}m`, cardX + cardW - 4, cardY + 6.3, { align: 'right' });

        // ── Pure-vector 3D Isometric Slab Schematic inside card ──
        const cosA = 0.866;
        const sinA = 0.45;
        const proj = (x: number, y: number, z: number): [number, number] => [
            (x - y) * cosA,
            (x + y) * sinA - z,
        ];

        const drawQuad = (
            p0: [number, number],
            p1: [number, number],
            p2: [number, number],
            p3: [number, number],
            fill: [number, number, number],
            stroke?: [number, number, number],
            sw = 0.12
        ) => {
            doc.setFillColor(fill[0], fill[1], fill[2]);
            if (stroke) {
                doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
                doc.setLineWidth(sw);
            }
            const style = stroke ? 'FD' : 'F';
            doc.lines(
                [
                    [p1[0] - p0[0], p1[1] - p0[1]],
                    [p2[0] - p1[0], p2[1] - p1[1]],
                    [p3[0] - p2[0], p3[1] - p2[1]],
                ],
                p0[0],
                p0[1],
                [1, 1],
                style,
                true
            );
        };

        const rW = Math.max(0.8, widthM);
        const rL = Math.max(0.8, lengthM);
        const normScale = 30 / Math.max(rW, rL);
        const wIso = rW * normScale;
        const lIso = rL * normScale;
        const zBase = 2.6;
        const zBeam = 3.2;
        const zBlock = 2.7;

        const isoCorners = [
            proj(0, 0, zBeam),
            proj(wIso, 0, zBeam),
            proj(wIso, lIso, -zBase),
            proj(0, lIso, -zBase),
            proj(0, 0, -zBase),
            proj(wIso, lIso, 0),
        ];
        const minIx = Math.min(...isoCorners.map((c) => c[0]));
        const maxIx = Math.max(...isoCorners.map((c) => c[0]));
        const minIy = Math.min(...isoCorners.map((c) => c[1]));
        const maxIy = Math.max(...isoCorners.map((c) => c[1]));
        const fitScale = Math.min((cardW - 14) / Math.max(1, maxIx - minIx), 36 / Math.max(1, maxIy - minIy));
        const ox = cardX + cardW / 2 - ((minIx + maxIx) / 2) * fitScale;
        const oy = cardY + 30.5 - ((minIy + maxIy) / 2) * fitScale;

        const mapPt = (x: number, y: number, z: number): [number, number] => {
            const p = proj(x, y, z);
            return [ox + p[0] * fitScale, oy + p[1] * fitScale];
        };

        const drawIsoBox = (
            x0: number,
            y0: number,
            x1: number,
            y1: number,
            z0: number,
            z1: number,
            topRgb: [number, number, number],
            leftRgb: [number, number, number],
            rightRgb: [number, number, number],
            strokeRgb: [number, number, number],
            sw = 0.1
        ) => {
            const t00 = mapPt(x0, y0, z1);
            const t10 = mapPt(x1, y0, z1);
            const t11 = mapPt(x1, y1, z1);
            const t01 = mapPt(x0, y1, z1);
            const b10 = mapPt(x1, y0, z0);
            const b11 = mapPt(x1, y1, z0);
            const b01 = mapPt(x0, y1, z0);
            drawQuad(t01, t11, b11, b01, leftRgb, strokeRgb, sw);
            drawQuad(t10, t11, b11, b10, rightRgb, strokeRgb, sw);
            drawQuad(t00, t10, t11, t01, topRgb, strokeRgb, sw);
        };

        // Ambient shadow
        drawQuad(
            mapPt(0.9, 0.9, -zBase - 0.8),
            mapPt(wIso + 0.9, 0.9, -zBase - 0.8),
            mapPt(wIso + 0.9, lIso + 0.9, -zBase - 0.8),
            mapPt(0.9, lIso + 0.9, -zBase - 0.8),
            [226, 232, 240]
        );

        // Slab support base
        drawIsoBox(0, 0, wIso, lIso, -zBase, 0, [241, 245, 249], [203, 213, 225], [148, 163, 184], [71, 85, 105], 0.18);

        // Beams & blocks strictly inside the room walls (painter's sorted back-to-front)
        const beamsParallelToLength = isBalcony ? lengthM >= widthM : lengthM <= widthM;
        const runIso = beamsParallelToLength ? wIso : lIso;
        const spanIso = beamsParallelToLength ? lIso : wIso;
        const positionsToDraw = Math.max(1, Math.min(beamPositions || 1, 14));
        const singleThick = Math.max(0.75, Math.min(1.4, runIso * 0.042));
        const pairGap = isDoubleTBeam ? 0.25 : 0;
        const groupThick = isDoubleTBeam ? singleThick * 2 + pairGap : singleThick;
        const pad = 0.5;
        const usableRun = Math.max(0, runIso - groupThick - pad * 2);

        const groupStarts: number[] = [];
        if (positionsToDraw === 1) {
            groupStarts.push((runIso - groupThick) / 2);
        } else {
            for (let b = 0; b < positionsToDraw; b++) {
                groupStarts.push(pad + (b * usableRun) / (positionsToDraw - 1));
            }
        }

        const pdfBoxes: Array<{
            depth: number;
            x0: number;
            y0: number;
            x1: number;
            y1: number;
            z1: number;
            isBeam: boolean;
        }> = [];

        // Add beams
        groupStarts.forEach((gs) => {
            const subs = isDoubleTBeam ? [gs, gs + singleThick + pairGap] : [gs];
            subs.forEach((bs) => {
                const x0 = beamsParallelToLength ? bs : pad;
                const x1 = beamsParallelToLength ? bs + singleThick : spanIso - pad;
                const y0 = beamsParallelToLength ? pad : bs;
                const y1 = beamsParallelToLength ? spanIso - pad : bs + singleThick;
                pdfBoxes.push({ depth: (x0 + x1) / 2 + (y0 + y1) / 2 + 0.05, x0, y0, x1, y1, z1: zBeam, isBeam: true });
            });
        });

        // Add hollow blocks inside bays between adjacent beams
        const renderBlocks = Math.min(blocksPerRow, 12);
        for (let bi = 0; bi < groupStarts.length - 1; bi++) {
            const bayStart = groupStarts[bi] + groupThick + 0.25;
            const bayEnd = groupStarts[bi + 1] - 0.25;
            if (bayEnd <= bayStart + 0.35) continue;
            const usableSpan = spanIso - pad * 2;
            const cell = usableSpan / renderBlocks;
            for (let j = 0; j < renderBlocks; j++) {
                const s0 = pad + j * cell + cell * 0.08;
                const s1 = pad + (j + 1) * cell - cell * 0.08;
                const x0 = beamsParallelToLength ? bayStart : s0;
                const x1 = beamsParallelToLength ? bayEnd : s1;
                const y0 = beamsParallelToLength ? s0 : bayStart;
                const y1 = beamsParallelToLength ? s1 : bayEnd;
                pdfBoxes.push({ depth: (x0 + x1) / 2 + (y0 + y1) / 2, x0, y0, x1, y1, z1: zBlock, isBeam: false });
            }
        }

        pdfBoxes.sort((a, b) => a.depth - b.depth);
        pdfBoxes.forEach((box) => {
            if (box.isBeam) {
                drawIsoBox(
                    box.x0,
                    box.y0,
                    box.x1,
                    box.y1,
                    0,
                    box.z1,
                    isDoubleTBeam ? [29, 78, 216] : [9, 83, 136],
                    isDoubleTBeam ? [30, 58, 138] : [12, 74, 110],
                    isDoubleTBeam ? [23, 37, 84] : [8, 47, 73],
                    [15, 23, 42],
                    0.1
                );
            } else {
                drawIsoBox(
                    box.x0,
                    box.y0,
                    box.x1,
                    box.y1,
                    0,
                    box.z1,
                    [253, 230, 138],
                    [245, 158, 11],
                    [217, 119, 6],
                    [146, 64, 14],
                    0.07
                );
            }
        });

        // Single clean technician placement instruction at bottom of card
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(9, 83, 136);
        const footerLine =
            totalBeamPcs > 0
                ? isDoubleTBeam
                    ? `${totalBeamPcs} pcs (${beamPositions} double) of ${beamCutLen.toFixed(2)}m | ${blocksPerRow} blocks/row`
                    : `${totalBeamPcs} pcs of ${beamCutLen.toFixed(2)}m | ${blocksPerRow} blocks per row`
                : `Wall-to-wall | ${blocksPerRow} blocks per row`;
        doc.text(footerLine, cardX + cardW / 2, cardY + cardH - 3.8, { align: 'center' });
    });

    if (action === 'print') {
        const blobUrl = doc.output('bloburl');
        const printWin = window.open(blobUrl, '_blank');
        if (printWin) {
            printWin.focus();
        }
    } else {
        doc.save(`Technical-Layout-${clientInfo.projectName || 'Site'}.pdf`);
    }
    return true;
};

export const exportLayoutSheetToPdf = async (elementId: string = 'printable-layout-sheet', fileName: string = 'Technical-Layout-Sheet.pdf') => {
    if (typeof window === 'undefined') return false;
    const targetEl = document.getElementById(elementId);
    if (!targetEl) return false;

    const html2canvas = (await import('html2canvas')).default;

    const prevDisplay = targetEl.style.display;
    const prevPos = targetEl.style.position;
    const prevLeft = targetEl.style.left;
    const prevTop = targetEl.style.top;
    const prevWidth = targetEl.style.width;

    targetEl.style.display = 'block';
    targetEl.style.position = 'absolute';
    targetEl.style.left = '-9999px';
    targetEl.style.top = '0px';
    targetEl.style.width = '794px';

    try {
        const canvas = await html2canvas(targetEl, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
        });

        targetEl.style.display = prevDisplay;
        targetEl.style.position = prevPos;
        targetEl.style.left = prevLeft;
        targetEl.style.top = prevTop;
        targetEl.style.width = prevWidth;

        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        const imgWidth = pdfWidth;
        const imgHeight = (canvas.height * pdfWidth) / canvas.width;

        let heightLeft = imgHeight;
        let position = 0;

        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;

        while (heightLeft > 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pdfHeight;
        }

        pdf.save(fileName);
        return true;
    } catch (err) {
        console.error('Error generating layout PDF:', err);
        targetEl.style.display = prevDisplay;
        targetEl.style.position = prevPos;
        targetEl.style.left = prevLeft;
        targetEl.style.top = prevTop;
        targetEl.style.width = prevWidth;
        return false;
    }
};

export const generatePromaxSettlementPdf = (data: {
    projectInfo: {
        projectName: string;
        clientName: string;
        projectLocation: string;
    };
    settlement: PromaxSettlementResult;
}) => {
    const { projectInfo, settlement } = data;
    const doc = new jsPDF();
    const primaryColor = '#095388';
    const darkInk = '#141619';
    const reportDate = new Date().toLocaleDateString('en-GB');
    const stmtNo = `STMT-${String(Date.now()).slice(-6)}`;
    const fmt = (n: number) =>
        n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    addLogoToPdf(doc, primaryColor);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(primaryColor);
    doc.text('PROMAX SETTLEMENT STATEMENT', 196, 14, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`Ref: ${stmtNo}  |  Date: ${reportDate}`, 196, 19.5, { align: 'right' });
    doc.text('Internal Reconciliation - SilaPrecast / Promax Kenya Ltd', 196, 24.5, { align: 'right' });

    doc.setDrawColor(220, 220, 220);
    doc.line(14, 31, 196, 31);

    let y = 38;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(primaryColor);
    doc.text('PROJECT & AGREED RATES', 14, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(50);
    doc.text(`Project: ${projectInfo.projectName || 'N/A'}`, 14, y);
    doc.text(
        `T-Beam Rates: Sold KES ${settlement.soldTbeamRate}/m  |  Promax Buy KES ${settlement.promaxTbeamBuyRate}/m`,
        108,
        y
    );
    y += 4.8;
    doc.text(`Client: ${projectInfo.clientName || 'N/A'}`, 14, y);
    doc.text(
        `Flat Beam Rates: Sold KES ${settlement.soldFlatBeamRate}/m  |  Promax Buy KES ${settlement.promaxFlatBuyRate}/m`,
        108,
        y
    );
    y += 4.8;
    doc.text(`Location: ${projectInfo.projectLocation || 'N/A'}`, 14, y);
    doc.text(
        `Margin: ${settlement.profitMarginPercentage}%  |  VAT Rule: ${
            settlement.vatOnExtraTBeamsOnly ? '16% Extra T-Beams Only' : '16% All Extra Beams'
        }`,
        108,
        y
    );

    const rows: any[] = [];
    if (settlement.tbeamActualM > 0) {
        rows.push([
            `T-Beam Price Spread (${settlement.tbeamActualM.toFixed(2)}m x KES ${(
                settlement.soldTbeamRate - settlement.promaxTbeamBuyRate
            ).toFixed(0)})`,
            fmt(settlement.tbeamSpread),
            '0.00',
            fmt(settlement.tbeamSpread),
        ]);
        rows.push([
            `Extra T-Beams (${settlement.profitMarginPercentage}% = ${settlement.tbeamExtraM.toFixed(
                2
            )}m x KES ${settlement.soldTbeamRate})`,
            fmt(settlement.tbeamExtraGross),
            `- ${fmt(settlement.tbeamExtraVat)}`,
            fmt(settlement.tbeamExtraNet),
        ]);
    }
    if (settlement.flatActualM > 0) {
        rows.push([
            `Flat Beam Price Spread (${settlement.flatActualM.toFixed(2)}m x KES ${(
                settlement.soldFlatBeamRate - settlement.promaxFlatBuyRate
            ).toFixed(0)})`,
            fmt(settlement.flatSpread),
            '0.00',
            fmt(settlement.flatSpread),
        ]);
        rows.push([
            `Extra Flat Beams (${settlement.profitMarginPercentage}% = ${settlement.flatExtraM.toFixed(
                2
            )}m x KES ${settlement.soldFlatBeamRate})`,
            fmt(settlement.flatExtraGross),
            settlement.flatExtraVat > 0 ? `- ${fmt(settlement.flatExtraVat)}` : '0.00',
            fmt(settlement.flatExtraNet),
        ]);
    }
    rows.push([
        `Block Commission (${settlement.totalBlocks.toLocaleString()} pcs x KES 5)`,
        fmt(settlement.blockCommission),
        '0.00',
        fmt(settlement.blockCommission),
    ]);
    if (settlement.discountAmount > 0) {
        rows.push([
            'Client Bargain Discount Deducted',
            `- ${fmt(settlement.discountAmount)}`,
            '0.00',
            `- ${fmt(settlement.discountAmount)}`,
        ]);
    }
    rows.push([
        { content: 'TOTAL SETTLEMENT DUE TO SI-LATECH', styles: { fontStyle: 'bold', fillColor: [238, 245, 250] } },
        { content: `KES ${fmt(settlement.totalGrossDue)}`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [238, 245, 250] } },
        { content: `- KES ${fmt(settlement.totalVat)}`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [238, 245, 250] } },
        { content: `KES ${fmt(settlement.totalNetDue)}`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [238, 245, 250] } },
    ]);

    autoTable(doc, {
        head: [['SETTLEMENT COMPONENT', 'GROSS (KES)', '16% VAT (KES)', 'NET DUE (KES)']],
        body: rows,
        startY: y + 7,
        theme: 'grid',
        headStyles: { fillColor: [9, 83, 136], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 3 },
        columnStyles: {
            0: { cellWidth: 94 },
            1: { halign: 'right', cellWidth: 30 },
            2: { halign: 'right', cellWidth: 28 },
            3: { halign: 'right', cellWidth: 30 },
        },
    });

    let curY = (doc as any).lastAutoTable.finalY + 7;

    // Cash-Flow Reconciliation strip
    doc.setFillColor(246, 245, 242);
    doc.setDrawColor(216, 213, 205);
    doc.roundedRect(14, curY, 182, 13, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(darkInk);
    doc.text(
        `Client Sale Total: KES ${fmt(settlement.netClientSale)}   |   Promax Factory Cost: KES ${fmt(
            settlement.totalPromaxFactoryCost
        )}   |   Net Margin: ${settlement.netMarginPct.toFixed(2)}%`,
        18,
        curY + 8
    );

    curY += 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(primaryColor);
    doc.text('PAYMENTS RECEIVED FROM PROMAX', 14, curY);

    const paymentRows =
        settlement.payments.length > 0
            ? settlement.payments.map((p, idx) => [
                  String(idx + 1),
                  p.date || 'N/A',
                  p.reference || '—',
                  p.note || 'Instalment payment',
                  `KES ${fmt(Number(p.amount) || 0)}`,
              ])
            : [['—', '—', '—', 'No payments recorded yet', 'KES 0.00']];

    autoTable(doc, {
        head: [['#', 'DATE', 'REFERENCE', 'NOTE', 'AMOUNT PAID']],
        body: paymentRows,
        startY: curY + 4,
        theme: 'grid',
        headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { cellWidth: 28 },
            2: { cellWidth: 38 },
            4: { halign: 'right', cellWidth: 34, fontStyle: 'bold' },
        },
    });

    curY = (doc as any).lastAutoTable.finalY + 9;

    // Final Balance Banner
    doc.setFillColor(246, 245, 242);
    doc.setDrawColor(216, 213, 205);
    doc.roundedRect(14, curY, 84, 18, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100);
    doc.text('TOTAL PAID BY PROMAX', 18, curY + 6);
    doc.setFontSize(12);
    doc.setTextColor(darkInk);
    doc.text(`KES ${fmt(settlement.totalPaidByPromax)}`, 18, curY + 13.5);

    doc.setFillColor(9, 83, 136);
    doc.roundedRect(104, curY, 92, 18, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(210, 230, 245);
    doc.text('REMAINING BALANCE PROMAX OWES', 192, curY + 6, { align: 'right' });
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(`KES ${fmt(settlement.remainingBalanceOwed)}`, 192, curY + 13.5, { align: 'right' });

    const safeSlug = (projectInfo.projectName || stmtNo)
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    doc.save(`PROMAX-Settlement-${safeSlug}.pdf`);
    return true;
};
