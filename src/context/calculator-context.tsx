
'use client';

import React, { createContext, useContext, useState, useMemo, ReactNode, useEffect, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import type {
  Room,
  CalculationDefaults,
  RoomCalculation,
  ConcreteCalculation,
  BrcCalculation,
  AggregatedRoomGroup,
  LintelCalculation,
  TimberAndPropsCalculation,
  LintelSteelCalculation,
  BuildingBlock,
  ApartmentGroup,
} from '@/lib/calculator';
import {
  DEFAULTS,
  NEW_PROJECT_DEFAULTS,
  calcRoomBlocksAndBeams,
  calcConcrete,
  calcBRC,
  calcLintelConcrete,
  getAggregatedRoomBreakdown,
  calcTimberAndProps,
  calcLintelSteel,
  calculateProjectTotals,
  calcSharedWallDeduction,
} from '@/lib/calculator';
import { useFirebase } from '@/firebase';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  serverTimestamp,
  Timestamp,
  onSnapshot,
} from 'firebase/firestore';
import { updateProjectData, PlanData } from '@/firebase/data-manager';

export type { PlanData };

export interface ProjectData {
  id: string;
  name: string;
  clientName?: string;
  clientContact?: string;
  projectLocation?: string;
  contactPerson?: string;
  rooms: Room[];
  settings: CalculationDefaults;
  lintelLength: number;
  buildingBlocks?: BuildingBlock[];
  planData?: PlanData;
  displayUnit?: 'm' | 'ft';
  costEstimationEnabled?: boolean;
  pricingRates?: Record<string, number>;
  calculatedTotals?: Record<string, any>;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  status?: string;
  assignedTo?: string;
  salesRep?: string;
  salesRepName?: string;
  leadStatus?: string;
  conversionStatus?: string;
}

export type ProjectDetails = {
    name: string;
    clientName?: string;
    clientContact?: string;
    projectLocation?: string;
    contactPerson?: string;
};


type PerRoomCalculation = {
  room: Room;
  roomCalcs: RoomCalculation;
  concreteCalcs: ConcreteCalculation;
  brcCalcs: BrcCalculation;
  timberCalcs: TimberAndPropsCalculation;
};

type ProjectTotals = {
  totalArea: number;
  totalBlocks: number;
  totalActualBeamLength: number;
  totalInvoiceBeamLength: number;
  totalProfitBeamLength: number;
  totalBeamProfitValue: number;
  totalActualMetresProfit?: number;
  totalGrossExtraMetresValue?: number;
  totalExtraMetresVat?: number;
  totalNetExtraMetresProfit?: number;
  totalBlockCommission: number;
  totalProjectProfit: number;
  totalLintelLength: number;
  rawLintelLength: number;
  sharedWallDeduction: number;
  totalConcreteVolume: number;
  totalCementBags: number;
  totalSandTonnes: number;
  totalBallastTonnes: number;
  wastagePercentage: number;
  brc: BrcCalculation;
  lintel: LintelCalculation;
  timber: {
    total3x2pieces: number;
    total3x2m: number;
    total3x2ft: number;
    total6x1m: number;
    total6x1ft: number;
    totalProps: number;
  };
  lintelSteel: LintelSteelCalculation;
  beamType?: 'flat' | 'tbeam' | 'hybrid';
  isHybrid?: boolean;
  beamsTonnage?: number;
  blocksTonnage?: number;
  totalTonnage?: number;
  hybridBreakdown?: any;
};

interface CalculatorContextType {
  rooms: Room[];
  setRooms: (rooms: Room[]) => void;
  addRoom: () => void;
  updateRoom: (id: string, keyOrUpdates: 'name' | 'length' | 'width' | 'shape' | 'trapezium' | 'beamType' | 'singleBeamOnly' | Partial<Room>, value?: any) => void;
  deleteRoom: (id: string) => void;
  settings: CalculationDefaults;
  setSettings: React.Dispatch<React.SetStateAction<CalculationDefaults>>;
  lintelLength: number;
  setLintelLength: (length: number) => void;
  // Building Blocks
  buildingBlocks: BuildingBlock[];
  setBuildingBlocks: (blocks: BuildingBlock[]) => void;
  addBlock: () => void;
  updateBlockName: (blockId: string, name: string) => void;
  deleteBlock: (blockId: string) => void;
  addApartmentToBlock: (blockId: string) => void;
  updateApartmentName: (blockId: string, aptId: string, name: string) => void;
  deleteApartment: (blockId: string, aptId: string) => void;
  assignRoomToApartment: (blockId: string, aptId: string, roomId: string) => void;
  unassignRoomFromApartment: (blockId: string, aptId: string, roomId: string) => void;
  perRoomCalculations: PerRoomCalculation[];
  aggregatedBreakdown: AggregatedRoomGroup[];
  totals: ProjectTotals;
  clearCalculator: () => void;
  planData: PlanData | null;
  setPlanData: React.Dispatch<React.SetStateAction<PlanData | null>>;
  loadedProjectId: string | null;
  setLoadedProjectId: (id: string | null) => void;
  projectName: string;
  setProjectName: (name: string) => void;
  clientName: string;
  clientContact: string;
  projectLocation: string;
  contactPerson: string;
  logoUrl: string | null;
  setLogoUrl: (url: string | null) => void;
  saveProject: (details: ProjectDetails) => Promise<string | undefined>;
  loadProjectData: (projectData: ProjectData | null) => void;
  displayUnit: 'm' | 'ft';
  setDisplayUnit: (unit: 'm' | 'ft') => void;
  costEstimationEnabled: boolean;
  setCostEstimationEnabled: (val: boolean) => void;
  pricingRates: {
    beamFlatRate: number;
    beamTbeamRate: number;
    blockFlatRate: number;
    blockTbeamRate: number;
    promaxTbeamBuyRate: number;
    promaxFlatBuyRate: number;
    cementRate: number;
    sandRate: number;
    ballastRate: number;
    brcRate: number;
    propRate: number;
    profitMarginPercentage: number;
    flatProfitMarginPercentage: number;
    tbeamProfitMarginPercentage: number;
  };
  setPricingRates: React.Dispatch<React.SetStateAction<{
    beamFlatRate: number;
    beamTbeamRate: number;
    blockFlatRate: number;
    blockTbeamRate: number;
    promaxTbeamBuyRate: number;
    promaxFlatBuyRate: number;
    cementRate: number;
    sandRate: number;
    ballastRate: number;
    brcRate: number;
    propRate: number;
    profitMarginPercentage: number;
    flatProfitMarginPercentage: number;
    tbeamProfitMarginPercentage: number;
  }>>;
  updatePricingRates: (newRates: Partial<{
    beamFlatRate: number;
    beamTbeamRate: number;
    blockFlatRate: number;
    blockTbeamRate: number;
    promaxTbeamBuyRate: number;
    promaxFlatBuyRate: number;
    cementRate: number;
    sandRate: number;
    ballastRate: number;
    brcRate: number;
    propRate: number;
    profitMarginPercentage: number;
    flatProfitMarginPercentage: number;
    tbeamProfitMarginPercentage: number;
    lastChangeSummary: string;
    updatedAt: string;
  }>) => Promise<void>;
}

const CalculatorContext = createContext<CalculatorContextType | undefined>(undefined);

const LOGO_STORAGE_KEY = 'silacalc-logo';

export type PricingRates = {
  beamFlatRate: number;
  beamTbeamRate: number;
  blockFlatRate: number;
  blockTbeamRate: number;
  promaxTbeamBuyRate: number;
  promaxFlatBuyRate: number;
  cementRate: number;
  sandRate: number;
  ballastRate: number;
  brcRate: number;
  propRate: number;
  profitMarginPercentage: number;
  flatProfitMarginPercentage: number;
  tbeamProfitMarginPercentage: number;
  [key: string]: number;
};

const DEFAULT_PRICING_RATES: PricingRates = {
  beamFlatRate: 520,
  beamTbeamRate: 1200,
  blockFlatRate: 85,
  blockTbeamRate: 100,
  promaxTbeamBuyRate: 900,
  promaxFlatBuyRate: 500,
  cementRate: 800,
  sandRate: 3000,
  ballastRate: 3200,
  brcRate: 25000,
  propRate: 500,
  profitMarginPercentage: 15,
  flatProfitMarginPercentage: 15,
  tbeamProfitMarginPercentage: 15,
};

export const CalculatorProvider = ({ children }: { children: ReactNode }) => {
  const [rooms, setRooms] = useState<Room[]>([
    {
      id: 'demo-living-room',
      name: 'Living Room (Demo)',
      length: 6,
      width: 4,
    },
  ]);
  const [settings, setSettings] = useState<CalculationDefaults>(NEW_PROJECT_DEFAULTS);
  const [lintelLength, setLintelLength] = useState<number>(0);
  const [buildingBlocks, setBuildingBlocks] = useState<BuildingBlock[]>([]);
  const [planData, setPlanData] = useState<PlanData | null>(null);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('');
  const [clientName, setClientName] = useState<string>('');
  const [clientContact, setClientContact] = useState<string>('');
  const [projectLocation, setProjectLocation] = useState<string>('');
  const [contactPerson, setContactPerson] = useState<string>('');
  const [logoUrl, setLogoUrlState] = useState<string | null>(null);
  const [displayUnit, setDisplayUnit] = useState<'m' | 'ft'>('m');
  const [costEstimationEnabled, setCostEstimationEnabled] = useState<boolean>(false);
  const [pricingRates, setPricingRates] = useState<PricingRates>(DEFAULT_PRICING_RATES);

  // Hydrate cached pricing rates client-side after mount to prevent SSR hydration mismatch
  useEffect(() => {
    try {
      const cached = localStorage.getItem('sila-pricing-rates');
      if (cached) {
        setPricingRates((prev) => ({
          ...prev,
          ...JSON.parse(cached),
        }));
      }
    } catch (e) {}
  }, []);
  const { toast } = useToast();
  const { firestore } = useFirebase();

  // Real-time Firestore Pricing Listener & Sync
  useEffect(() => {
    if (!firestore) return;
    const pricingRef = doc(firestore, 'settings', 'pricing');
    const unsubscribe = onSnapshot(pricingRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setPricingRates((prev: PricingRates) => {
          const updated = { ...prev, ...data };
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('sila-pricing-rates', JSON.stringify(updated));
            } catch (e) {}
          }
          return updated;
        });
        const fallbackMargin =
          data.profitMarginPercentage !== undefined ? Number(data.profitMarginPercentage) : 15;
        const flatMargin =
          data.flatProfitMarginPercentage !== undefined
            ? Number(data.flatProfitMarginPercentage)
            : fallbackMargin;
        const tbeamMargin =
          data.tbeamProfitMarginPercentage !== undefined
            ? Number(data.tbeamProfitMarginPercentage)
            : fallbackMargin;
        setSettings(prev => ({
          ...prev,
          profitMarginPercentage: fallbackMargin,
          flatProfitMarginPercentage: flatMargin,
          tbeamProfitMarginPercentage: tbeamMargin,
        }));
      }
    }, (error) => {
      console.warn("Pricing listener error:", error);
    });

    return () => unsubscribe();
  }, [firestore]);

  const updatePricingRates = useCallback(async (newRates: any) => {
    setPricingRates((prev: PricingRates) => {
      const updated = { ...prev, ...newRates };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('sila-pricing-rates', JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });
    setSettings(prev => ({
      ...prev,
      ...(newRates.profitMarginPercentage !== undefined
        ? { profitMarginPercentage: Number(newRates.profitMarginPercentage) }
        : {}),
      ...(newRates.flatProfitMarginPercentage !== undefined
        ? { flatProfitMarginPercentage: Number(newRates.flatProfitMarginPercentage) }
        : {}),
      ...(newRates.tbeamProfitMarginPercentage !== undefined
        ? { tbeamProfitMarginPercentage: Number(newRates.tbeamProfitMarginPercentage) }
        : {}),
    }));
    if (firestore) {
      try {
        const pricingRef = doc(firestore, 'settings', 'pricing');
        await setDoc(
          pricingRef,
          { ...newRates, updatedAt: new Date().toISOString() },
          { merge: true }
        );
        toast({
          title: "Pricing & Margins Synced Live",
          description: "Updated across calculators, official PDFs, and WhatsApp AI immediately.",
        });
      } catch (err) {
        console.error("Error updating pricing rates in Firestore:", err);
        toast({ title: "Sync Warning", description: "Local rates updated, but Firestore sync failed.", variant: "destructive" });
      }
    }
  }, [firestore, toast]);

  // Auto-saving effect for Firestore
  useEffect(() => {
    if (!loadedProjectId || !firestore) {
      return;
    }

    const projectRef = doc(firestore, 'projects', loadedProjectId);

    const calculatedTotals = calculateProjectTotals(rooms, settings, lintelLength, true, buildingBlocks);

    const projectData = {
      name: projectName,
      clientName,
      clientContact,
      projectLocation,
      contactPerson,
      rooms,
      settings,
      lintelLength,
      buildingBlocks,
      planData: planData || undefined,
      displayUnit,
      costEstimationEnabled,
      pricingRates,
      calculatedTotals,
      profit: calculatedTotals.totalProjectProfit,
    };
    
    const handler = setTimeout(() => {
      updateProjectData(projectRef, projectData);
    }, 1000); // Save 1 second after the last change

    return () => {
      clearTimeout(handler);
    };
  }, [rooms, settings, lintelLength, buildingBlocks, planData, displayUnit, costEstimationEnabled, pricingRates, projectName, clientName, clientContact, projectLocation, contactPerson, loadedProjectId, firestore]);

  const clearCalculator = useCallback(() => {
    setRooms([]);
    setSettings(NEW_PROJECT_DEFAULTS);
    setLintelLength(0);
    setBuildingBlocks([]);
    setPlanData(null);
    setLoadedProjectId(null);
    setProjectName('');
    setClientName('');
    setClientContact('');
    setProjectLocation('');
    setContactPerson('');
  }, []);

  const loadProjectData = useCallback((projectData: ProjectData | null) => {
    if (projectData?.id === loadedProjectId && projectData) return; // Avoid reloading the same project

    if (!projectData) {
      clearCalculator();
      return;
    }

    setRooms(projectData.rooms || []);
    setSettings(projectData.settings || DEFAULTS);
    setLintelLength(projectData.lintelLength || 0);
    setBuildingBlocks(projectData.buildingBlocks || []);
    if (projectData.planData) {
      setPlanData(projectData.planData);
    }
    if (projectData.displayUnit) {
      setDisplayUnit(projectData.displayUnit);
    }
    if (typeof projectData.costEstimationEnabled === 'boolean') {
      setCostEstimationEnabled(projectData.costEstimationEnabled);
    }
    if (projectData.pricingRates) {
      setPricingRates((prev: PricingRates) => ({ ...prev, ...projectData.pricingRates }));
    }
    setLoadedProjectId(projectData.id);
    setProjectName(projectData.name);
    setClientName(projectData.clientName || '');
    setClientContact(projectData.clientContact || '');
    setProjectLocation(projectData.projectLocation || '');
    setContactPerson(projectData.contactPerson || '');

  }, [clearCalculator, loadedProjectId]);


  useEffect(() => {
    try {
      const storedLogo = localStorage.getItem(LOGO_STORAGE_KEY);
      if (storedLogo) {
        setLogoUrlState(storedLogo);
      }
    } catch (error) {
      console.error("Failed to load logo from localStorage:", error);
    }
  }, []);

  const setLogoUrl = (url: string | null) => {
    try {
      if (url) {
        localStorage.setItem(LOGO_STORAGE_KEY, url);
      } else {
        localStorage.removeItem(LOGO_STORAGE_KEY);
      }
    } catch (error) {
      console.warn("Could not save logo to localStorage", error);
    }
    setLogoUrlState(url);
  };

  // ─── Building Block Management ───────────────────────────────────────────────

  const addBlock = useCallback(() => {
    setBuildingBlocks(prev => [
      ...prev,
      { id: crypto.randomUUID(), name: `Block ${prev.length + 1}`, apartments: [] }
    ]);
  }, []);

  const updateBlockName = useCallback((blockId: string, name: string) => {
    setBuildingBlocks(prev => prev.map(b => b.id === blockId ? { ...b, name } : b));
  }, []);

  const deleteBlock = useCallback((blockId: string) => {
    setBuildingBlocks(prev => prev.filter(b => b.id !== blockId));
  }, []);

  const addApartmentToBlock = useCallback((blockId: string) => {
    setBuildingBlocks(prev => prev.map(b => {
      if (b.id !== blockId) return b;
      return {
        ...b,
        apartments: [
          ...b.apartments,
          { id: crypto.randomUUID(), name: `Apt ${b.apartments.length + 1}`, roomIds: [] }
        ]
      };
    }));
  }, []);

  const updateApartmentName = useCallback((blockId: string, aptId: string, name: string) => {
    setBuildingBlocks(prev => prev.map(b => {
      if (b.id !== blockId) return b;
      return {
        ...b,
        apartments: b.apartments.map(a => a.id === aptId ? { ...a, name } : a)
      };
    }));
  }, []);

  const deleteApartment = useCallback((blockId: string, aptId: string) => {
    setBuildingBlocks(prev => prev.map(b => {
      if (b.id !== blockId) return b;
      return { ...b, apartments: b.apartments.filter(a => a.id !== aptId) };
    }));
  }, []);

  const assignRoomToApartment = useCallback((blockId: string, aptId: string, roomId: string) => {
    setBuildingBlocks(prev => {
      // First remove the room from any existing apartment
      const cleaned = prev.map(b => ({
        ...b,
        apartments: b.apartments.map(a => ({
          ...a,
          roomIds: a.roomIds.filter(id => id !== roomId)
        }))
      }));
      // Then assign to the target apartment
      return cleaned.map(b => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          apartments: b.apartments.map(a => {
            if (a.id !== aptId) return a;
            return { ...a, roomIds: [...a.roomIds, roomId] };
          })
        };
      });
    });
  }, []);

  const unassignRoomFromApartment = useCallback((blockId: string, aptId: string, roomId: string) => {
    setBuildingBlocks(prev => prev.map(b => {
      if (b.id !== blockId) return b;
      return {
        ...b,
        apartments: b.apartments.map(a => {
          if (a.id !== aptId) return a;
          return { ...a, roomIds: a.roomIds.filter(id => id !== roomId) };
        })
      };
    }));
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────

  const saveProject = useCallback(async (details: ProjectDetails) => {
    if (!firestore) {
      toast({ title: 'Error', description: 'Database connection not available.', variant: 'destructive' });
      return;
    }

    const { name, ...clientDetails } = details;

    if (!name.trim()) {
      toast({ title: 'Error', description: 'Project name is required.', variant: 'destructive' });
      return;
    }

    const calculatedTotals = calculateProjectTotals(rooms, settings, lintelLength, true, buildingBlocks);
    const projectDataToSave = {
        name,
        ...clientDetails,
        rooms,
        settings,
        lintelLength,
        buildingBlocks,
        planData: planData || undefined,
        displayUnit,
        costEstimationEnabled,
        pricingRates,
        calculatedTotals,
        profit: calculatedTotals.totalProjectProfit,
    };
    
    if (loadedProjectId) {
      const projectRef = doc(firestore, 'projects', loadedProjectId);
      updateProjectData(projectRef, projectDataToSave);
      toast({ title: 'Project Updated', description: `Project "${name}" has been updated.` });
      setProjectName(name);
      setClientName(clientDetails.clientName || '');
      setClientContact(clientDetails.clientContact || '');
      setProjectLocation(clientDetails.projectLocation || '');
      setContactPerson(clientDetails.contactPerson || '');
      return loadedProjectId;
    }

    const collectionRef = collection(firestore, 'projects');
    const newProjectData = {
      ...projectDataToSave,
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    
    try {
      const docRef = await addDoc(collectionRef, newProjectData);
      setLoadedProjectId(docRef.id);
      setProjectName(name);
      setClientName(clientDetails.clientName || '');
      setClientContact(clientDetails.clientContact || '');
      setProjectLocation(clientDetails.projectLocation || '');
      setContactPerson(clientDetails.contactPerson || '');
      toast({ title: 'Project Saved', description: `Project "${name}" has been created.` });
      return docRef.id;
    } catch (error) {
      console.error("Failed to create project:", error);
      toast({ title: 'Error', description: 'Could not create new project.', variant: 'destructive' });
    }
  }, [loadedProjectId, rooms, settings, lintelLength, buildingBlocks, firestore, toast]);


  const addRoom = () => {
    setRooms([
      ...rooms,
      {
        id: crypto.randomUUID(),
        name: `Room ${rooms.length + 1}`,
        length: 0,
        width: 0,
      },
    ]);
  };

  const updateRoom = (id: string, keyOrUpdates: 'name' | 'length' | 'width' | 'shape' | 'trapezium' | 'beamType' | 'singleBeamOnly' | Partial<Room>, value?: any) => {
    setRooms(
      rooms.map((room) => {
        if (room.id !== id) return room;
        if (typeof keyOrUpdates === 'object') {
          return { ...room, ...keyOrUpdates };
        }
        return { ...room, [keyOrUpdates]: value };
      })
    );
  };

  const deleteRoom = (id: string) => {
    // Also remove from any apartment assignments
    setBuildingBlocks(prev => prev.map(b => ({
      ...b,
      apartments: b.apartments.map(a => ({
        ...a,
        roomIds: a.roomIds.filter(rid => rid !== id)
      }))
    })));
    setRooms(rooms.filter((room) => room.id !== id));
  };
  

  const effectiveSettings: CalculationDefaults = useMemo(() => ({
    ...settings,
    beamFlatRate: pricingRates.beamFlatRate || settings.beamFlatRate || 520,
    beamTbeamRate: pricingRates.beamTbeamRate || settings.beamTbeamRate || 1200,
    blockFlatRate: pricingRates.blockFlatRate || settings.blockFlatRate || 85,
    blockTbeamRate: pricingRates.blockTbeamRate || settings.blockTbeamRate || 100,
    noDoubleOnBalconies: settings.noDoubleOnBalconies !== false,
  }), [settings, pricingRates]);

  const perRoomCalculations: PerRoomCalculation[] = useMemo(() => {
    return rooms.map((r) => {
      const roomBeamType: 'flat' | 'tbeam' = r.beamType || effectiveSettings.beamType || 'flat';
      const roomSettings: CalculationDefaults = {
        ...effectiveSettings,
        beamType: roomBeamType,
        singleBeamsOnly: !!(r.singleBeamOnly || effectiveSettings.singleBeamsOnly || effectiveSettings.forceSingleBeams),
      };
      const beamPrice = roomBeamType === 'tbeam'
        ? (effectiveSettings.beamTbeamRate || 1200)
        : (effectiveSettings.beamFlatRate || 520);
      const roomCalcs = calcRoomBlocksAndBeams(r.length, r.width, roomSettings, beamPrice, r.name, true, r.trapezium);
      const concreteCalcs = calcConcrete(roomCalcs, roomSettings);
      const brcCalcs = calcBRC(concreteCalcs.area, roomSettings);
      const timberCalcs = calcTimberAndProps(r, roomSettings);
      return { room: r, roomCalcs, concreteCalcs, brcCalcs, timberCalcs };
    });
  }, [rooms, effectiveSettings]);

  const aggregatedBreakdown: AggregatedRoomGroup[] = useMemo(() => {
    return getAggregatedRoomBreakdown(rooms, effectiveSettings);
  }, [rooms, effectiveSettings]);


  const totals: ProjectTotals = useMemo(() => {
    return calculateProjectTotals(rooms, effectiveSettings, lintelLength, true, buildingBlocks);
  }, [rooms, effectiveSettings, lintelLength, buildingBlocks]);
  
  return (
    <CalculatorContext.Provider
      value={{
        rooms,
        setRooms,
        addRoom,
        updateRoom,
        deleteRoom,
        settings,
        setSettings,
        lintelLength,
        setLintelLength,
        buildingBlocks,
        setBuildingBlocks,
        addBlock,
        updateBlockName,
        deleteBlock,
        addApartmentToBlock,
        updateApartmentName,
        deleteApartment,
        assignRoomToApartment,
        unassignRoomFromApartment,
        perRoomCalculations,
        aggregatedBreakdown,
        totals,
        clearCalculator,
        planData,
        setPlanData,
        loadedProjectId,
        setLoadedProjectId,
        projectName,
        setProjectName,
        clientName,
        clientContact,
        projectLocation,
        contactPerson,
        logoUrl,
        setLogoUrl,
        saveProject,
        loadProjectData,
        displayUnit,
        setDisplayUnit,
        costEstimationEnabled,
        setCostEstimationEnabled,
        pricingRates,
        setPricingRates,
        updatePricingRates,
      }}
    >
      {children}
    </CalculatorContext.Provider>
  );
};

export const useCalculator = (): CalculatorContextType => {
  const context = useContext(CalculatorContext);
  if (context === undefined) {
    throw new Error('useCalculator must be used within a CalculatorProvider');
  }
  return context;
};
