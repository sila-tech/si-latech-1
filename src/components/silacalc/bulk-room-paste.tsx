'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { ClipboardList, Plus, Replace, X } from 'lucide-react';
import type { Room } from '@/lib/calculator';

export interface ParsedPasteRoom {
  name: string;
  length: number;
  width: number;
  beamType?: 'flat' | 'tbeam';
  isBalconyNote: boolean;
}

export function parseBulkRoomLines(
  rawText: string,
  defaultBeamType: 'flat' | 'tbeam',
  autoTagBalconiesAsTBeam: boolean = true
): ParsedPasteRoom[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedPasteRoom[] = [];
  let fallbackCounter = 1;

  for (const line of lines) {
    // Match dimensions such as "1.8 by 6.4", "6080 x 4050", "5.3 × 6.4", "3.2 * 4.1"
    const dimRegex = /(\d+(?:\.\d+)?)\s*(?:m|mm)?\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)\s*(?:m|mm)?/i;
    const match = line.match(dimRegex);
    if (!match) continue;

    let d1 = parseFloat(match[1]);
    let d2 = parseFloat(match[2]);
    if (isNaN(d1) || isNaN(d2) || d1 <= 0 || d2 <= 0) continue;

    // Auto-convert millimetres to metres when values look like mm (>= 50)
    if (d1 >= 50 || d2 >= 50) {
      d1 = Math.round((d1 / 1000) * 1000) / 1000;
      d2 = Math.round((d2 / 1000) * 1000) / 1000;
    }

    const beforeDim = line.slice(0, match.index).replace(/[:\-–—.,]+$/, '').trim();
    const afterDim = line.slice((match.index || 0) + match[0].length).trim();
    const combinedText = `${beforeDim} ${afterDim}`.toLowerCase();

    const isBalconyNote =
      /\b(balcony|balconies|bal\.?|bl\.?|verandah|veranda|baraza|cantilever)\b/i.test(combinedText) ||
      /inc\.?\s*bl/i.test(combinedText);

    const hasExplicitTBeam = /\b(t-?beam|tbeam|t\s*beams?)\b/i.test(afterDim) || /\s+t$/i.test(afterDim) || /^t$/i.test(afterDim);
    const hasExplicitFlat = /\b(flat|flat-?beam|f\s*beams?)\b/i.test(afterDim) || /\s+f$/i.test(afterDim) || /^f$/i.test(afterDim);

    let roomBeamType: 'flat' | 'tbeam' = defaultBeamType;
    if (hasExplicitTBeam) {
      roomBeamType = 'tbeam';
    } else if (hasExplicitFlat) {
      roomBeamType = 'flat';
    } else if (autoTagBalconiesAsTBeam && isBalconyNote) {
      roomBeamType = 'tbeam';
    }

    // Clean trailing beam tags from display label
    const cleanAfter = afterDim
      .replace(/\b(t-?beam|tbeam|flat-?beam|flat)\b/gi, '')
      .replace(/^\s*[tf]\s*$/i, '')
      .trim();

    let name = beforeDim;
    if (!name && cleanAfter) {
      name = cleanAfter;
    } else if (name && cleanAfter && cleanAfter.length <= 28) {
      name = `${name} (${cleanAfter})`;
    }
    if (!name) {
      name = `Room ${fallbackCounter}`;
    }
    fallbackCounter++;

    results.push({
      name,
      length: d1,
      width: d2,
      beamType: roomBeamType,
      isBalconyNote,
    });
  }

  return results;
}

interface BulkRoomPasteProps {
  defaultBeamType: 'flat' | 'tbeam';
  onImportRooms: (newRooms: Room[], replaceExisting: boolean) => void;
}

export function BulkRoomPaste({ defaultBeamType, onImportRooms }: BulkRoomPasteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [autoTagBalconies, setAutoTagBalconies] = useState(true);
  const [overrides, setOverrides] = useState<Record<number, 'flat' | 'tbeam'>>({});

  const parsed = useMemo(() => {
    const base = parseBulkRoomLines(rawText, defaultBeamType, autoTagBalconies);
    return base.map((item, idx) => ({
      ...item,
      beamType: overrides[idx] || item.beamType || defaultBeamType,
    }));
  }, [rawText, defaultBeamType, autoTagBalconies, overrides]);

  const handleApply = (replaceExisting: boolean) => {
    if (parsed.length === 0) return;
    const roomsToInsert: Room[] = parsed.map((p) => ({
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `room-${Date.now()}-${Math.random()}`,
      name: p.name,
      length: p.length,
      width: p.width,
      beamType: p.beamType,
    }));
    onImportRooms(roomsToInsert, replaceExisting);
    setRawText('');
    setOverrides({});
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsOpen(true)}
        className="h-9 px-3.5 text-xs font-medium rounded-[4px] border-[#D8D5CD] bg-white text-[#141619] hover:bg-[#F6F5F2] flex items-center gap-1.5"
      >
        <ClipboardList className="h-3.5 w-3.5 text-[#095388]" />
        <span>Paste Room List</span>
      </Button>
    );
  }

  return (
    <div className="w-full bg-white border border-[#095388]/40 rounded-[6px] p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#141619] flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#095388]" />
            Quick Paste Room Dimensions (WhatsApp / Notebook)
          </h3>
          <p className="text-xs text-[#6E7480] mt-0.5">
            Paste one room per line in metres or millimetres (e.g. <span className="font-code">1.8 by 6.4</span>, <span className="font-code">RM 1 6080 x 4050 T</span>, or <span className="font-code">Balcony a 1200 x 3150</span>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="p-1 text-[#6E7480] hover:text-[#141619] rounded"
          aria-label="Close bulk paste"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <textarea
        rows={5}
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          setOverrides({});
        }}
        placeholder={`1.8 by 6.4\n5.3 by 6.4\n1.8 by 3.7\nBalcony a 1200 x 3150`}
        className="w-full rounded-[4px] border border-[#D8D5CD] bg-[#FAF9F7] px-3.5 py-2.5 font-code text-xs text-[#141619] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#095388]"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-xs text-[#4B5262] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoTagBalconies}
            onChange={(e) => setAutoTagBalconies(e.target.checked)}
            className="rounded border-[#D8D5CD] text-[#095388] focus:ring-[#095388]"
          />
          <span>Auto-assign Balconies &amp; Balcony-Inclusive rooms to T-Beams</span>
        </label>

        <span className="text-xs font-medium text-[#095388]">
          {parsed.length} {parsed.length === 1 ? 'room' : 'rooms'} detected
        </span>
      </div>

      {parsed.length > 0 && (
        <div className="max-h-48 overflow-y-auto border border-[#E4E2DC] rounded-[4px] divide-y divide-[#E4E2DC] bg-white">
          {parsed.map((item, idx) => (
            <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-[#141619] truncate">{item.name}</span>
                <span className="font-code text-[#6E7480] shrink-0">
                  {item.length.toFixed(2)}m &times; {item.width.toFixed(2)}m
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setOverrides((prev) => ({ ...prev, [idx]: 'flat' }))}
                  className={`px-2 py-0.5 rounded-[3px] text-[10px] font-medium border transition-colors ${
                    item.beamType === 'flat'
                      ? 'bg-[#141619] text-white border-[#141619]'
                      : 'bg-white text-[#6E7480] border-[#E4E2DC]'
                  }`}
                >
                  Flat
                </button>
                <button
                  type="button"
                  onClick={() => setOverrides((prev) => ({ ...prev, [idx]: 'tbeam' }))}
                  className={`px-2 py-0.5 rounded-[3px] text-[10px] font-medium border transition-colors ${
                    item.beamType === 'tbeam'
                      ? 'bg-[#095388] text-white border-[#095388]'
                      : 'bg-white text-[#6E7480] border-[#E4E2DC]'
                  }`}
                >
                  T-Beam
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          disabled={parsed.length === 0}
          onClick={() => handleApply(false)}
          className="h-9 px-4 text-xs font-medium rounded-[4px] border-[#095388] text-[#095388] hover:bg-[#EEF5FA]"
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Append {parsed.length} Room{parsed.length === 1 ? '' : 's'}
        </Button>
        <Button
          type="button"
          disabled={parsed.length === 0}
          onClick={() => handleApply(true)}
          className="h-9 px-4 text-xs font-medium rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white"
        >
          <Replace className="h-3.5 w-3.5 mr-1" />
          Replace All with {parsed.length} Room{parsed.length === 1 ? '' : 's'}
        </Button>
      </div>
    </div>
  );
}
