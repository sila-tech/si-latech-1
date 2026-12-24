'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Download, Plus, Trash2, Compass } from 'lucide-react';
import {
  generateCadLayingPlanPdf,
  roomsToDefaultCadBays,
  type CadBaySpec,
} from '@/lib/cad-laying-plan';

interface CadLayingPlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  clientName?: string;
  location?: string;
  defaultBeamType: 'flat' | 'tbeam';
  rooms: Array<{ name?: string; length?: number; width?: number }>;
}

export function CadLayingPlanModal({
  open,
  onOpenChange,
  projectName,
  clientName,
  location,
  defaultBeamType,
  rooms,
}: CadLayingPlanModalProps) {
  const [beamType, setBeamType] = useState<'flat' | 'tbeam'>(defaultBeamType);
  const [bays, setBays] = useState<CadBaySpec[]>([]);

  useEffect(() => {
    if (open) {
      setBeamType(defaultBeamType);
      setBays(roomsToDefaultCadBays(rooms, defaultBeamType));
    }
  }, [open, rooms, defaultBeamType]);

  const updateBay = (id: string, patch: Partial<CadBaySpec>) => {
    setBays((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBay = () => {
    const maxY = bays.reduce((m, b) => Math.max(m, b.yMm + b.hMm), 0);
    setBays((prev) => [
      ...prev,
      {
        id: `bay-${Date.now()}`,
        label: `BAY ${prev.length + 1}`,
        xMm: 200,
        yMm: maxY + 200,
        wMm: 3500,
        hMm: 3000,
        beamDir: 'h',
        bearingMm: 150,
        spacingMm: beamType === 'tbeam' ? 600 : 550,
        isVoid: false,
        isDouble: false,
      },
    ]);
  };

  const removeBay = (id: string) => {
    setBays((prev) => prev.filter((b) => b.id !== id));
  };

  const handleDownload = () => {
    generateCadLayingPlanPdf(bays, {
      projectName,
      clientName,
      location,
      beamType,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-black text-slate-900">
            <Compass className="h-5 w-5 text-[#095388]" />
            CAD Beam &amp; Block Laying Plan (A3 PDF)
          </DialogTitle>
          <DialogDescription>
            Adjust any bay&apos;s dimensions, position, beam direction, bearing, double T-beam, or mark a Staircase Void (X) — then export a razor-sharp A3 structural laying sheet with BMxx tags &amp; cutting schedule.
          </DialogDescription>
        </DialogHeader>

        {/* Controls bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-100">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={() => setBeamType('flat')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                beamType === 'flat' ? 'bg-[#095388] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Flat Beams (120mm Blocks)
            </button>
            <button
              type="button"
              onClick={() => setBeamType('tbeam')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                beamType === 'tbeam' ? 'bg-[#095388] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Prestressed T-Beams (150mm Blocks)
            </button>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addBay} className="gap-1.5 font-bold">
            <Plus className="h-4 w-4" /> Add Bay / Void
          </Button>
        </div>

        {/* Editable bays table */}
        <div className="flex-1 overflow-y-auto py-3">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
                <th className="py-2 px-2 text-left">Room / Bay</th>
                <th className="py-2 px-1 text-center">X (m)</th>
                <th className="py-2 px-1 text-center">Y (m)</th>
                <th className="py-2 px-1 text-center">Width (m)</th>
                <th className="py-2 px-1 text-center">Depth (m)</th>
                <th className="py-2 px-1 text-center">Beams</th>
                <th className="py-2 px-1 text-center">Bearing</th>
                <th className="py-2 px-1 text-center">Spacing</th>
                <th className="py-2 px-1 text-center">2×</th>
                <th className="py-2 px-1 text-center">Void X</th>
                <th className="py-2 px-1" />
              </tr>
            </thead>
            <tbody>
              {bays.map((b) => (
                <tr key={b.id} className={`border-b border-slate-100 ${b.isVoid ? 'bg-red-50/50' : ''}`}>
                  <td className="py-1.5 px-2">
                    <Input
                      value={b.label}
                      onChange={(e) => updateBay(b.id, { label: e.target.value })}
                      className="h-8 text-xs font-semibold min-w-[130px]"
                    />
                  </td>
                  <td className="py-1.5 px-1">
                    <Input
                      type="number"
                      step="0.1"
                      value={(b.xMm / 1000).toFixed(2)}
                      onChange={(e) => updateBay(b.id, { xMm: Math.round(Number(e.target.value || 0) * 1000) })}
                      className="h-8 text-xs text-center w-16"
                    />
                  </td>
                  <td className="py-1.5 px-1">
                    <Input
                      type="number"
                      step="0.1"
                      value={(b.yMm / 1000).toFixed(2)}
                      onChange={(e) => updateBay(b.id, { yMm: Math.round(Number(e.target.value || 0) * 1000) })}
                      className="h-8 text-xs text-center w-16"
                    />
                  </td>
                  <td className="py-1.5 px-1">
                    <Input
                      type="number"
                      step="0.1"
                      value={(b.wMm / 1000).toFixed(2)}
                      onChange={(e) => updateBay(b.id, { wMm: Math.max(300, Math.round(Number(e.target.value || 0) * 1000)) })}
                      className="h-8 text-xs text-center w-16"
                    />
                  </td>
                  <td className="py-1.5 px-1">
                    <Input
                      type="number"
                      step="0.1"
                      value={(b.hMm / 1000).toFixed(2)}
                      onChange={(e) => updateBay(b.id, { hMm: Math.max(300, Math.round(Number(e.target.value || 0) * 1000)) })}
                      className="h-8 text-xs text-center w-16"
                    />
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    <button
                      type="button"
                      disabled={b.isVoid}
                      onClick={() => updateBay(b.id, { beamDir: b.beamDir === 'h' ? 'v' : 'h' })}
                      className="px-2 py-1 rounded border border-slate-300 bg-white font-bold text-[#095388] disabled:opacity-40"
                    >
                      {b.beamDir === 'h' ? '↔ Horiz' : '↕ Vert'}
                    </button>
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    <select
                      disabled={b.isVoid}
                      value={b.bearingMm}
                      onChange={(e) => updateBay(b.id, { bearingMm: Number(e.target.value) })}
                      className="h-8 rounded border border-slate-300 bg-white px-1 text-xs disabled:opacity-40"
                    >
                      <option value={100}>100mm</option>
                      <option value={150}>150mm</option>
                      <option value={200}>200mm</option>
                    </select>
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    <select
                      disabled={b.isVoid}
                      value={b.spacingMm}
                      onChange={(e) => updateBay(b.id, { spacingMm: Number(e.target.value) })}
                      className="h-8 rounded border border-slate-300 bg-white px-1 text-xs disabled:opacity-40"
                    >
                      <option value={500}>500mm</option>
                      <option value={550}>550mm</option>
                      <option value={600}>600mm</option>
                    </select>
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    <input
                      type="checkbox"
                      disabled={b.isVoid}
                      checked={Boolean(b.isDouble)}
                      onChange={(e) => updateBay(b.id, { isDouble: e.target.checked })}
                      className="h-4 w-4 accent-[#095388]"
                    />
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(b.isVoid)}
                      onChange={(e) => updateBay(b.id, { isVoid: e.target.checked })}
                      className="h-4 w-4 accent-red-600"
                    />
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    <button
                      type="button"
                      onClick={() => removeBay(b.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                      title="Remove bay"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t pt-3">
          <p className="text-xs text-slate-500">
            {bays.filter((b) => !b.isVoid).length} slab bays · {bays.filter((b) => b.isVoid).length} open voids
          </p>
          <Button
            type="button"
            onClick={handleDownload}
            className="bg-[#095388] hover:bg-[#073f68] text-white font-bold h-10 px-6 rounded-xl gap-2"
          >
            <Download className="h-4 w-4" /> Download A3 CAD Laying Plan (.pdf)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
