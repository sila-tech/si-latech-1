



'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';

import { useFormStatus } from 'react-dom';

import { useRouter } from 'next/navigation';

import Image from 'next/image';

import { cn } from '@/lib/utils';

import {

  Card,

  CardContent,

  CardDescription,

  CardHeader,

  CardTitle,

} from '@/components/ui/card';

import {

  Dialog,

  DialogContent,

  DialogDescription,

  DialogFooter,

  DialogHeader,

  DialogTitle,

  DialogTrigger,

  DialogClose,

} from '@/components/ui/dialog';

import { Button } from '@/components/ui/button';

import { Input } from '@/components/ui/input';

import { Label } from '@/components/ui/label';

import {

  Download,

  FileText,

  Loader2,

  Wand2,

  List,

  FileDown,

  Warehouse,

  Sheet,

  Save,

  Hammer,

  FilePlus,

  Search,

  Trash2,

} from 'lucide-react';


import { handleGenerateQuote, QuoteState } from '@/lib/actions';

import { useToast } from '@/hooks/use-toast';

import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';

import { Textarea } from '../ui/textarea';

import type { Room, CalculationDefaults } from '@/lib/calculator';

import { 

  calculateProjectTotals,

  calcRoomBlocksAndBeams,

  calcConcrete,

  getBeamUnitWeightKg,

  getBlockUnitWeightKg,

  calcBRC,

  calcTimberAndProps,

  getAggregatedRoomBreakdown

} from '@/lib/calculator';

import jsPDF from 'jspdf';

import 'jspdf-autotable';

import { useCalculator } from '@/context/calculator-context';

import Link from 'next/link';

import { format, formatDistanceToNow } from 'date-fns';

import { ScrollArea } from '../ui/scroll-area';

import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';

import { collection, query, orderBy } from 'firebase/firestore';

import { saveGeneratedQuote } from '@/lib/firestore';

import { generatePromaxPdf } from '@/lib/pdf-utils';

import type { ProjectData } from '@/context/calculator-context';





type ClientInfo = {

  clientName: string;

  projectName: string;

  projectLocation: string;

  clientContact: string;

  contactPerson: string;

  selectedFloor?: string;

  beamSystemScope?: 'active' | 'flat' | 'tbeam' | 'both';

  beamsAndBlocksOnly?: boolean;

};



function SubmitButton({

  children,

  ...props

}: React.ComponentProps<typeof Button>) {

  const { pending } = useFormStatus();

  return (

    <Button {...props} disabled={pending}>

      {pending && <Loader2 className="mr-2 animate-spin" />}

      {children}

    </Button>

  );

}



const ClientInfoDialog = ({ onGenerateClick, title, description, open, onOpenChange, showBeamSelector = false }: { onGenerateClick: (clientInfo: ClientInfo) => void; title: string; description: string; open: boolean, onOpenChange: (open: boolean) => void; showBeamSelector?: boolean; }) => {

  const { projectName, clientName, clientContact, projectLocation, contactPerson, rooms, settings, totals } = useCalculator();



  const [clientInfo, setClientInfo] = useState<ClientInfo>({

    clientName: clientName || '',

    projectName: projectName || '',

    projectLocation: projectLocation || '',

    clientContact: clientContact || '',

    contactPerson: contactPerson || '',

    selectedFloor: 'all',

    beamSystemScope: 'active',

    beamsAndBlocksOnly: true,

  });



  const [size, setSize] = useState<{ width: number; height: number }>({ width: 512, height: 580 });

  const [isResizing, setIsResizing] = useState(false);



  useEffect(() => {

    if (open && typeof window !== 'undefined') {

      const defaultWidth = Math.min(512, window.innerWidth * 0.95);

      const defaultHeight = Math.min(580, window.innerHeight * 0.9);

      setSize({ width: defaultWidth, height: defaultHeight });

    }

  }, [open]);



  useEffect(() => {

    if (!isResizing) return;



    const handleMouseMove = (e: MouseEvent) => {

      const centerX = window.innerWidth / 2;

      const centerY = window.innerHeight / 2;

      

      const newWidth = Math.max(360, Math.min(window.innerWidth * 0.95, 2 * Math.abs(e.clientX - centerX)));

      const newHeight = Math.max(250, Math.min(window.innerHeight * 0.95, 2 * Math.abs(e.clientY - centerY)));



      setSize({ width: newWidth, height: newHeight });

    };



    const handleTouchMove = (e: TouchEvent) => {

      if (e.touches.length === 0) return;

      const touch = e.touches[0];

      const centerX = window.innerWidth / 2;

      const centerY = window.innerHeight / 2;



      const newWidth = Math.max(360, Math.min(window.innerWidth * 0.95, 2 * Math.abs(touch.clientX - centerX)));

      const newHeight = Math.max(250, Math.min(window.innerHeight * 0.95, 2 * Math.abs(touch.clientY - centerY)));



      setSize({ width: newWidth, height: newHeight });

    };



    const handleMouseUp = () => {

      setIsResizing(false);

    };



    window.addEventListener('mousemove', handleMouseMove);

    window.addEventListener('mouseup', handleMouseUp);

    window.addEventListener('touchmove', handleTouchMove);

    window.addEventListener('touchend', handleMouseUp);



    return () => {

      window.removeEventListener('mousemove', handleMouseMove);

      window.removeEventListener('mouseup', handleMouseUp);

      window.removeEventListener('touchmove', handleTouchMove);

      window.removeEventListener('touchend', handleMouseUp);

    };

  }, [isResizing]);



  const handleMouseDown = (e: React.MouseEvent) => {

    e.preventDefault();

    setIsResizing(true);

  };



  const handleTouchStart = (e: React.TouchEvent) => {

    setIsResizing(true);

  };



  const uniqueFloors = useMemo(() => {

    const floorsSet = new Set<string>();

    rooms.forEach(r => {

      if (r.name.includes(':')) {

        floorsSet.add(r.name.split(':')[0].trim());

      }

    });

    return Array.from(floorsSet);

  }, [rooms]);



  useEffect(() => {

    setClientInfo({

        clientName: clientName || '',

        projectName: projectName || '',

        projectLocation: projectLocation || '',

        clientContact: clientContact || '',

        contactPerson: contactPerson || '',

        selectedFloor: uniqueFloors.length > 0 ? 'separate' : 'all',

        beamSystemScope: 'active',

        beamsAndBlocksOnly: true,

    });

  }, [projectName, clientName, clientContact, projectLocation, contactPerson, open, uniqueFloors]);





  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {

    const { id, value } = e.target;

    setClientInfo(prev => ({ ...prev, [id]: value }));

  };



  const handleGenerate = () => {

    onGenerateClick(clientInfo);

  };



  return (

    <Dialog open={open} onOpenChange={onOpenChange}>

      <DialogContent 

        className={cn(

          "max-w-none flex flex-col gap-0 transition-none", 

          isResizing && "select-none cursor-se-resize"

        )} 

        style={{ 

          width: `${size.width}px`, 

          height: `${size.height}px`,

          maxWidth: '95vw',

          maxHeight: '95vh'

        }}

      >

        <DialogHeader className="pb-4 border-b">

          <DialogTitle>{title}</DialogTitle>

          <DialogDescription>{description}</DialogDescription>

        </DialogHeader>

        

        <div className="flex-1 overflow-y-auto min-h-0 py-4 pr-1 space-y-4">

          <div className="grid grid-cols-2 gap-4">

            <div className="space-y-2">

              <Label htmlFor="clientName">Client Name</Label>

              <Input id="clientName" value={clientInfo.clientName} onChange={handleChange} placeholder="e.g., John Doe" />

            </div>

            <div className="space-y-2">

              <Label htmlFor="clientContact">Client Contact</Label>

              <Input id="clientContact" value={clientInfo.clientContact} onChange={handleChange} placeholder="e.g., +254 7..."/>

            </div>

          </div>

          <div className="space-y-2">

            <Label htmlFor="projectName">Project Name</Label>

            <Input id="projectName" value={clientInfo.projectName} onChange={handleChange} placeholder="e.g., Residential House"/>

          </div>

          <div className="space-y-2">

            <Label htmlFor="projectLocation">Project Location</Label>

            <Input id="projectLocation" value={clientInfo.projectLocation} onChange={handleChange} placeholder="e.g., Karen, Nairobi" />

          </div>

          <div className="space-y-2">

            <Label htmlFor="contactPerson">Site Contact Person</Label>

            <Input id="contactPerson" value={clientInfo.contactPerson} onChange={handleChange} placeholder="e.g., Site Foreman" />

          </div>

          

          {showBeamSelector && (

            <div className="space-y-3">

              <div className="space-y-1.5">

                <Label htmlFor="beamSystemScope" className="text-xs text-muted-foreground font-bold">Choose Beam System Quote</Label>

                <select

                  id="beamSystemScope"

                  value={clientInfo.beamSystemScope || 'active'}

                  onChange={(e) => setClientInfo(prev => ({ ...prev, beamSystemScope: e.target.value as any }))}

                  className="flex h-10 w-full rounded-md border border-input bg-background text-foreground px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"

                >

                  <option value="active">

                    {totals.isHybrid

                      ? 'Active Layout (Hybrid: T-Beams + Flat Beams)'

                      : `Currently Active System (${totals.beamType === 'tbeam' || settings.beamType === 'tbeam' ? 'T-Beam' : 'Flat Beam'})`}

                  </option>

                  <option value="flat">Flat Beam System Only (All Rooms)</option>

                  <option value="tbeam">T-Beam System Only (All Rooms)</option>

                  <option value="both">Both Systems Comparison (Flat vs T-Beam PDF)</option>

                </select>

              </div>



              <label className="flex items-start gap-2.5 p-3 rounded-[4px] border border-[#E4E2DC] bg-[#FAF9F7] cursor-pointer select-none">

                <input

                  type="checkbox"

                  checked={clientInfo.beamsAndBlocksOnly !== false}

                  onChange={(e) =>

                    setClientInfo((prev) => ({

                      ...prev,

                      beamsAndBlocksOnly: e.target.checked,

                    }))

                  }

                  className="mt-0.5 rounded border-[#D8D5CD] text-[#095388]"

                />

                <span className="text-xs text-[#141619] leading-snug">

                  <strong>Beams &amp; Blocks Only</strong>

                  <span className="block text-[11px] text-[#6E7480]">

                    Exclude cement, sand, ballast, BRC mesh &amp; support props from client quote total

                  </span>

                </span>

              </label>

            </div>

          )}

          

          {uniqueFloors.length > 0 && (

            <div className="space-y-3 p-3.5 border border-amber-500/20 bg-amber-500/5 rounded-lg shadow-inner">

              <div className="flex items-center gap-2">

                <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />

                <p className="text-xs font-bold text-amber-500 uppercase tracking-wider">Plan Reader Intelligence</p>

              </div>

              <p className="text-sm text-foreground font-medium">

                I can see {uniqueFloors.length} floor{uniqueFloors.length > 1 ? 's' : ''} on the plan ({uniqueFloors.join(', ')}). Which quote do you want?

              </p>

              <div className="space-y-1.5">

                <Label htmlFor="selectedFloor" className="text-xs text-muted-foreground font-bold">Choose Quote Scope</Label>

                <select

                  id="selectedFloor"

                  value={clientInfo.selectedFloor}

                  onChange={(e) => setClientInfo(prev => ({ ...prev, selectedFloor: e.target.value }))}

                  className="flex h-10 w-full rounded-md border border-input bg-background text-foreground px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"

                >

                  <option value="separate">All Floors (Separate Pages in One PDF)</option>

                  <option value="all">All Floors (Combined Summary Page Only)</option>

                  {uniqueFloors.map(floor => (

                    <option key={floor} value={floor}>{floor} Only</option>

                  ))}

                </select>

              </div>

            </div>

          )}

        </div>

        

        <DialogFooter className="pt-4 border-t">

          <DialogClose asChild>

            <Button type="button" variant="secondary">Cancel</Button>

          </DialogClose>

          <Button onClick={handleGenerate}>Generate & Download</Button>

        </DialogFooter>



        {/* Resize Handle */}

        <div 

          onMouseDown={handleMouseDown}

          onTouchStart={handleTouchStart}

          className="absolute bottom-1 right-1 h-4 w-4 cursor-se-resize flex items-end justify-end group z-50 select-none"

        >

          <svg

            width="12"

            height="12"

            viewBox="0 0 12 12"

            fill="none"

            stroke="currentColor"

            strokeWidth="1.5"

            className="text-muted-foreground/40 group-hover:text-primary transition-colors"

          >

            <path d="M11 2L2 11M11 6L6 11M11 10L10 11" strokeLinecap="round" />

          </svg>

        </div>

      </DialogContent>

    </Dialog>

  );

};



const addLogoToPdf = (doc: jsPDF, color: string) => {

    try {

        doc.addImage('/logo.png', 'PNG', 14, 7, 16, 16);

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





let fadedLogoBase64 = '';



if (typeof window !== 'undefined') {

  const img = new window.Image();

  img.crossOrigin = 'anonymous';

  img.onload = () => {

    try {

      const canvas = document.createElement('canvas');

      canvas.width = img.width;

      canvas.height = img.height;

      const ctx = canvas.getContext('2d');

      if (ctx) {

        ctx.globalAlpha = 0.025; // 2.5% opacity for perfect faded watermark look

        ctx.drawImage(img, 0, 0);

        fadedLogoBase64 = canvas.toDataURL('image/png');

      }

    } catch (e) {

      console.error('Failed to pre-fade watermark logo:', e);

    }

  };

  img.src = '/logo.png';

}



const addPdfBackground = (doc: jsPDF) => {

    const pageCount = (doc as any).internal.getNumberOfPages();

    

    for (let i = 1; i <= pageCount; i++) {

        doc.setPage(i);

        

        try {

            if (fadedLogoBase64) {

                // Pre-faded base64 has baked-in transparency, rendering perfectly on all mobile phones & laptops

                doc.addImage(fadedLogoBase64, 'PNG', 45, 90, 120, 120, undefined, 'FAST');

            } else {

                // Fallback to GState if base64 is not yet loaded

                if ((doc as any).setGState) {

                    const gState = new (doc as any).GState({ opacity: 0.03 });

                    (doc as any).setGState(gState);

                }

                doc.addImage('/logo.png', 'PNG', 45, 90, 120, 120, undefined, 'FAST');

                if ((doc as any).setGState) {

                    const gStateReset = new (doc as any).GState({ opacity: 1.0 });

                    (doc as any).setGState(gStateReset);

                }

            }

        } catch (e) {

            // Skip watermark if image or GState is missing

        }

    }

};



const LoadProjectDialog = () => {

    const router = useRouter();

    const [isOpen, setIsOpen] = useState(false);

    const { firestore } = useFirebase();



    const projectsQuery = useMemoFirebase(

      () => (firestore && isOpen) ? query(collection(firestore, 'projects'), orderBy('createdAt', 'desc')) : null,

      [firestore, isOpen]

    );



    const { data: projects, isLoading } = useCollection<ProjectData>(projectsQuery);



    const handleLoad = (id: string) => {

        router.push(`/project/${id}`);

        setIsOpen(false);

    };



    return (

        <Dialog open={isOpen} onOpenChange={setIsOpen}>

            <DialogTrigger asChild>

                <Button variant="outline" className="w-full">

                    <Search /> Load Project

                </Button>

            </DialogTrigger>

            <DialogContent className="max-w-md">

                <DialogHeader>

                    <DialogTitle>Load Project</DialogTitle>

                    <DialogDescription>

                        Select a project from the list below to continue working.

                    </DialogDescription>

                </DialogHeader>

                <ScrollArea className="max-h-96 -mx-6 px-6">

                    <div className="space-y-2 py-4">

                        {isLoading && <p className="text-center text-muted-foreground">Loading projects...</p>}

                        {!isLoading && projects && projects.length > 0 ? (

                            projects.map((proj) => {

                                const roomCount = proj.rooms?.length || 0;

                                const hasPlan = !!proj.planData?.imageUri;

                                const area = proj.calculatedTotals?.totalArea || proj.rooms?.reduce((acc, r) => acc + (r.length * r.width), 0) || 0;



                                return (

                                    <div key={proj.id} className="group flex items-center justify-between p-3 border border-slate-100 rounded-xl hover:bg-slate-50 hover:border-slate-200 transition-all cursor-pointer" onClick={() => handleLoad(proj.id)}>

                                        <div className="flex-1">

                                            <div className="flex items-center gap-2">

                                                <p className="font-bold text-slate-900 text-sm">{proj.name}</p>

                                                {hasPlan && (

                                                    <span className="text-[9px] font-semibold uppercase tracking-wider bg-[#EEF5FA] text-[#095388] px-1.5 py-0.5 rounded-[3px]">

                                                        CAD Plan

                                                    </span>

                                                )}

                                            </div>

                                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">

                                                <span>{roomCount} room{roomCount !== 1 ? 's' : ''} ({area.toFixed(1)}mÂ²)</span>

                                                {proj.projectLocation && <span>â€¢ {proj.projectLocation}</span>}

                                            </div>

                                            {proj.createdAt && (

                                                <p className="text-[10px] text-slate-400 mt-0.5">

                                                    Saved {formatDistanceToNow(proj.createdAt?.seconds ? new Date(proj.createdAt.seconds * 1000) : (typeof proj.createdAt?.toDate === 'function' ? proj.createdAt.toDate() : new Date()), { addSuffix: true })}

                                                </p>

                                            )}

                                        </div>

                                    </div>

                                );

                            })

                        ) : (

                           !isLoading && <p className="text-center text-muted-foreground py-8">No saved projects found.</p>

                        )}

                    </div>

                </ScrollArea>

                <DialogFooter>

                    <DialogClose asChild>

                        <Button type="button" variant="secondary">Close</Button>

                    </DialogClose>

                </DialogFooter>

            </DialogContent>

        </Dialog>

    );

};





export function ActionsCard() {

  const router = useRouter();

  const {

    rooms,

    totals,

    settings,

    perRoomCalculations,

    aggregatedBreakdown,

    loadedProjectId,

    projectName,

    clientName,

    clientContact,

    projectLocation,

    contactPerson,

    clearCalculator,

    saveProject,

    lintelLength,

    costEstimationEnabled,

    pricingRates,

  } = useCalculator();

  const { auth, user, firestore } = useFirebase();

  const { toast } = useToast();



  const effectiveSettings = useMemo(() => ({

    ...settings,

    beamFlatRate: pricingRates.beamFlatRate ?? settings.beamFlatRate ?? 520,

    beamTbeamRate: pricingRates.beamTbeamRate ?? settings.beamTbeamRate ?? 1200,

    blockFlatRate: pricingRates.blockFlatRate ?? settings.blockFlatRate ?? 85,

    blockTbeamRate: pricingRates.blockTbeamRate ?? settings.blockTbeamRate ?? 100,

  }), [settings, pricingRates]);



  const [aiQuoteFloor, setAiQuoteFloor] = useState<string>('all');



  const uniqueFloors = useMemo(() => {

    const floorsSet = new Set<string>();

    rooms.forEach(r => {

      if (r.name.includes(':')) {

        floorsSet.add(r.name.split(':')[0].trim());

      }

    });

    return Array.from(floorsSet);

  }, [rooms]);



  const activeQuoteTotals = useMemo(() => {

    if (aiQuoteFloor === 'all') return totals;

    const floorRooms = rooms.filter(r => r.name.startsWith(aiQuoteFloor + ':'));

    return calculateProjectTotals(floorRooms, settings, 0);

  }, [aiQuoteFloor, rooms, totals, settings]);







  const [isInvoiceDialogOpen, setInvoiceDialogOpen] = useState(false);

  const [isScheduleDialogOpen, setScheduleDialogOpen] = useState(false);

  const [isBreakdownDialogOpen, setBreakdownDialogOpen] = useState(false);

  const [isAggregatedDialogOpen, setAggregatedDialogOpen] = useState(false);

  const [isTimberScheduleOpen, setTimberScheduleOpen] = useState(false);

  

  const [isSaveDialogOpen, setSaveDialogOpen] = useState(false);

  const [isAuthDialogOpen, setAuthDialogOpen] = useState(false);

  

  const [projectDetails, setProjectDetails] = useState({

      name: '',

      clientName: '',

      clientContact: '',

      projectLocation: '',

      contactPerson: ''

  });



  useEffect(() => {

    if (isSaveDialogOpen) {

      setProjectDetails({

        name: projectName || `Project on ${format(new Date(), 'PP')}`,

        clientName: clientName || '',

        clientContact: clientContact || '',

        projectLocation: projectLocation || '',

        contactPerson: contactPerson || ''

      });

    }

  }, [isSaveDialogOpen, projectName, clientName, clientContact, projectLocation, contactPerson]);



  const handleGoogleSignIn = async () => {

    try {

      const provider = new GoogleAuthProvider();

      await signInWithPopup(auth, provider);

      setAuthDialogOpen(false);

      setSaveDialogOpen(true);

      toast({ title: 'Signed In', description: 'You have signed in with Google successfully.' });

    } catch (err: any) {

      console.error('Google Sign-in failed:', err);

      toast({ title: 'Auth Failed', description: 'Could not complete Google Sign-in.', variant: 'destructive' });

    }

  };



  const handleContinueAsGuest = () => {

    setAuthDialogOpen(false);

    setSaveDialogOpen(true);

  };



  const handleSaveClick = async () => {

    if (!user && !loadedProjectId) {

      setAuthDialogOpen(true);

    } else {

      setSaveDialogOpen(true);

    }

  };



  const handleCreateNew = () => {

    router.push('/');

    clearCalculator();

  }



  const handleDownloadInvoice = (clientInfo: ClientInfo, isOptimized: boolean = false, overrideBeamType?: 'flat' | 'tbeam') => {

    if (clientInfo.beamSystemScope === 'both' && !overrideBeamType) {

      handleDownloadBothQuotes(clientInfo, isOptimized);

      return;

    }



    const doc = new jsPDF();

    const primaryColor = '#095388';

    const darkInk = '#141619';

    const invoiceDate = new Date().toLocaleDateString('en-GB');



    const beamsAndBlocksOnly = clientInfo.beamsAndBlocksOnly !== false;

    const forcedScope: 'flat' | 'tbeam' | null =

      overrideBeamType ||

      (clientInfo.beamSystemScope === 'flat'

        ? 'flat'

        : clientInfo.beamSystemScope === 'tbeam'

          ? 'tbeam'

          : null);



    const activeBeamType: 'flat' | 'tbeam' = forcedScope || effectiveSettings.beamType || 'flat';

    const activeSettings = forcedScope

      ? { ...effectiveSettings, beamType: forcedScope }

      : effectiveSettings;



    // When user explicitly selects Flat Only or T-Beam Only in the dialog, override per-room beamType

    const scopedRooms: Room[] = forcedScope

      ? rooms.map((r) => ({ ...r, beamType: forcedScope }))

      : rooms;



    const suffix = forcedScope ? `-${forcedScope.toUpperCase()}` : '';

    const invoiceNumber = `SILA-${String(Date.now()).slice(-6)}${suffix}`;



    const tbeamRate = pricingRates.beamTbeamRate ?? 1200;

    const tblockRate = pricingRates.blockTbeamRate ?? 100;

    const flatBeamRate = pricingRates.beamFlatRate ?? 520;

    const flatBlockRate = pricingRates.blockFlatRate ?? 85;

    const fmtMoney = (n: number) =>

      n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });



    const computePageFinancials = (pageTotals: any) => {

      const hb = pageTotals.hybridBreakdown;

      const pageIsHybrid = Boolean(

        pageTotals.isHybrid &&

          hb &&

          hb.tbeam?.invoiceBeamLength > 0 &&

          hb.flat?.invoiceBeamLength > 0

      );

      const pageSingleType: 'flat' | 'tbeam' =

        pageTotals.beamType === 'tbeam' ? 'tbeam' : activeBeamType;

      const singleBeamRate = pageSingleType === 'tbeam' ? tbeamRate : flatBeamRate;

      const singleBlockRate = pageSingleType === 'tbeam' ? tblockRate : flatBlockRate;



      const precastTotal = pageIsHybrid

        ? hb.tbeam.invoiceBeamLength * tbeamRate +

          hb.tbeam.billedBlocks * tblockRate +

          hb.flat.invoiceBeamLength * flatBeamRate +

          hb.flat.billedBlocks * flatBlockRate

        : pageTotals.totalInvoiceBeamLength * singleBeamRate +

          pageTotals.totalBlocks * singleBlockRate;



      let extraMaterialsTotal = 0;

      if (!beamsAndBlocksOnly) {

        extraMaterialsTotal =

          (pageTotals.totalCementBags || 0) * pricingRates.cementRate +

          (pageTotals.totalSandTonnes || 0) * pricingRates.sandRate +

          (pageTotals.totalBallastTonnes || 0) * pricingRates.ballastRate +

          (pageTotals.brc?.rollsNeeded || 0) * pricingRates.brcRate +

          (pageTotals.timber?.totalProps || 0) * pricingRates.propRate;

      }



      return {

        pageIsHybrid,

        pageSingleType,

        singleBeamRate,

        singleBlockRate,

        precastTotal,

        extraMaterialsTotal,

        grandTotal: precastTotal + extraMaterialsTotal,

      };

    };



    const renderFloorQuotePage = (pageTitle: string, pageTotals: any) => {

      addLogoToPdf(doc, primaryColor);



      const {

        pageIsHybrid,

        pageSingleType,

        singleBeamRate,

        singleBlockRate,

        grandTotal,

      } = computePageFinancials(pageTotals);

      const hb = pageTotals.hybridBreakdown;



      // --- Header ---

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(11);

      doc.setTextColor(primaryColor);

      doc.text('OFFICIAL QUOTE', 196, 13, { align: 'right' });



      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8);

      doc.setTextColor(95);

      doc.text('Ruiru, Behind Rubis Petrol Station', 196, 18, { align: 'right' });

      doc.text('Tel: +254 185 218 251 | sales@silaprecast.co.ke', 196, 22.5, { align: 'right' });

      doc.text('Web: silaprecast.co.ke', 196, 27, { align: 'right' });



      doc.setDrawColor(220, 220, 220);

      doc.line(14, 31, 196, 31);



      let blockStartY = 38;

      if (pageTitle && pageTitle !== 'OFFICIAL QUOTE') {

        doc.setFont('helvetica', 'bold');

        doc.setFontSize(10);

        doc.setTextColor(primaryColor);

        doc.text(pageTitle, 14, 37);

        blockStartY = 44;

      }



      const invoiceToX = 14;

      const shipToX = 110;

      const colWidth = 86;



      const systemLabel = pageIsHybrid

        ? 'Hybrid (T-Beams + Flat Beams)'

        : pageSingleType === 'tbeam'

          ? 'Prestressed T-Beam System'

          : 'Prestressed Flat Beam System';



      doc.setFont('helvetica', 'bold');

      doc.setFontSize(9.5);

      doc.setTextColor(primaryColor);

      doc.text('QUOTE TO', invoiceToX, blockStartY);

      doc.text('SITE & SPECIFICATION', shipToX, blockStartY);



      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8.8);

      doc.setTextColor(50);



      const drawWrappedCol = (x: number, yStart: number, lines: string[]) => {

        let y = yStart;

        lines.forEach((line) => {

          const wrapped = doc.splitTextToSize(line, colWidth);

          doc.text(wrapped, x, y);

          y += wrapped.length * 4.5 + 0.8;

        });

        return y;

      };



      const leftEndY = drawWrappedCol(invoiceToX, blockStartY + 5.5, [

        `Client Name: ${clientInfo.clientName || 'N/A'}`,

        `Project Name: ${clientInfo.projectName || 'N/A'}`,

        `Contact: ${clientInfo.clientContact || 'N/A'}`,

        `Contact Person: ${clientInfo.contactPerson || 'N/A'}`,

      ]);



      const rightEndY = drawWrappedCol(shipToX, blockStartY + 5.5, [

        `Site Location: ${clientInfo.projectLocation || 'N/A'}`,

        `System: ${systemLabel}`,

        `Total Slab Area: ${(pageTotals.totalArea || 0).toFixed(2)} sq.m`,

        `Quote No.: ${invoiceNumber} | Date: ${invoiceDate}`,

      ]);



      let currentY = Math.max(leftEndY, rightEndY) - 3;



      const tableRows: any[] = [];

      if (pageIsHybrid) {

        const tbeamBeamsTotal = hb.tbeam.invoiceBeamLength * tbeamRate;

        const tbeamBlocksTotal = hb.tbeam.billedBlocks * tblockRate;

        const flatBeamsTotal = hb.flat.invoiceBeamLength * flatBeamRate;

        const flatBlocksTotal = hb.flat.billedBlocks * flatBlockRate;



        tableRows.push(

          [

            'Prestressed T-Beams (Heavy Duty / Balconies)',

            `${hb.tbeam.invoiceBeamLength.toFixed(2)} m`,

            fmtMoney(tbeamRate),

            fmtMoney(tbeamBeamsTotal),

          ],

          [

            'T-Beam Hollow Infill Blocks (150mm)',

            `${hb.tbeam.billedBlocks.toLocaleString()} pcs`,

            fmtMoney(tblockRate),

            fmtMoney(tbeamBlocksTotal),

          ],

          [

            'Prestressed Flat Beams (Standard Rooms)',

            `${hb.flat.invoiceBeamLength.toFixed(2)} m`,

            fmtMoney(flatBeamRate),

            fmtMoney(flatBeamsTotal),

          ],

          [

            'Flat Beam Hollow Infill Blocks (120mm)',

            `${hb.flat.billedBlocks.toLocaleString()} pcs`,

            fmtMoney(flatBlockRate),

            fmtMoney(flatBlocksTotal),

          ]

        );

      } else {

        const beamsTotal = pageTotals.totalInvoiceBeamLength * singleBeamRate;

        const blocksTotal = pageTotals.totalBlocks * singleBlockRate;



        tableRows.push(

          [

            pageSingleType === 'tbeam' ? 'Prestressed T-Beams (m)' : 'Prestressed Flat Beams (m)',

            `${pageTotals.totalInvoiceBeamLength.toFixed(2)} m`,

            fmtMoney(singleBeamRate),

            fmtMoney(beamsTotal),

          ],

          [

            pageSingleType === 'tbeam'

              ? 'T-Beam Hollow Blocks 150mm (pcs)'

              : 'Flat Beam Hollow Blocks 120mm (pcs)',

            `${pageTotals.totalBlocks.toLocaleString()} pcs`,

            fmtMoney(singleBlockRate),

            fmtMoney(blocksTotal),

          ]

        );

      }



      if (!beamsAndBlocksOnly) {

        const cementTotal = pageTotals.totalCementBags * pricingRates.cementRate;

        const sandTotal = pageTotals.totalSandTonnes * pricingRates.sandRate;

        const ballastTotal = pageTotals.totalBallastTonnes * pricingRates.ballastRate;

        const brcTotal = (pageTotals.brc?.rollsNeeded || 0) * pricingRates.brcRate;

        const propsTotal = (pageTotals.timber?.totalProps || 0) * pricingRates.propRate;



        tableRows.push(

          ['Cement Bags (50kg)', `${pageTotals.totalCementBags} bags`, fmtMoney(pricingRates.cementRate), fmtMoney(cementTotal)],

          ['River Sand (Tonnes)', `${pageTotals.totalSandTonnes.toFixed(1)} t`, fmtMoney(pricingRates.sandRate), fmtMoney(sandTotal)],

          ['Ballast Aggregate (Tonnes)', `${pageTotals.totalBallastTonnes.toFixed(1)} t`, fmtMoney(pricingRates.ballastRate), fmtMoney(ballastTotal)],

          ['BRC Mesh Rolls', `${pageTotals.brc?.rollsNeeded || 0} rolls`, fmtMoney(pricingRates.brcRate), fmtMoney(brcTotal)],

          ['Timber Support Props', `${pageTotals.timber?.totalProps || 0} pcs`, fmtMoney(pricingRates.propRate), fmtMoney(propsTotal)]

        );

      }



      (doc as any).autoTable({

        head: [['DESCRIPTION', 'QTY / MTRS', 'RATE (KES)', 'AMOUNT (KES)']],

        body: tableRows,

        startY: currentY + 8,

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



      let finalY = (doc as any).lastAutoTable.finalY + 9;

      const beamsTonnage = pageTotals.beamsTonnage ?? (pageTotals.totalInvoiceBeamLength * getBeamUnitWeightKg(pageTotals.beamType || settings.beamType)) / 1000;

      const blocksTonnage = pageTotals.blocksTonnage ?? (pageTotals.totalBlocks * getBlockUnitWeightKg(pageTotals.beamType || settings.beamType)) / 1000;

      const approxTonnage = pageTotals.totalTonnage ?? beamsTonnage + blocksTonnage;



      // Side-by-side Total Estimated Tonnage & Balance Due Boxes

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

      doc.text(`Beams: ${beamsTonnage.toFixed(2)} t   |   Blocks: ${blocksTonnage.toFixed(2)} t`, 18, finalY + 16.8);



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

      doc.text(`KES ${fmtMoney(grandTotal)}`, 192, finalY + 14, { align: 'right' });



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

          `1. Scope: This quotation covers Precast Beams and Hollow Infill Blocks only. Cement, sand, ballast, timber props, and BRC mesh (est. ${pageTotals.brc?.rollsNeeded || 0} roll(s) of 48m x 2.4m) are excluded.`

        );

      } else {

        printNote(

          '1. Scope: Estimated supply costs for cement, sand, ballast, BRC mesh, and support props have been included alongside Precast Beams & Blocks.'

        );

      }

      printNote('2. Payment: All payments for beams and blocks are to be made to PROMAX KENYA LTD. Account details will be provided.');

      printNote('3. Terms of Payment: A 50% deposit must be made by the client before materials are processed, and the remaining 50% balance before materials are dispatched.');

      printNote('4. Installation Support: We provide a qualified technician paid by the client.');

    };



    const selectedFloor = clientInfo.selectedFloor || 'all';



    const uniqueFloors = Array.from(new Set(scopedRooms.map(r => {

      if (r.name.includes(':')) {

        return r.name.split(':')[0].trim();

      }

      return '';

    }).filter(Boolean)));



    let activeTotals = calculateProjectTotals(scopedRooms, activeSettings, lintelLength, isOptimized);

    let activeRooms = scopedRooms;



    if (selectedFloor === 'separate' && uniqueFloors.length > 1) {

      uniqueFloors.forEach((floor, idx) => {

        if (idx > 0) {

          doc.addPage();

        }

        const floorRooms = scopedRooms.filter(r => r.name.startsWith(floor + ':'));

        const floorTotals = calculateProjectTotals(floorRooms, activeSettings, 0, isOptimized);

        renderFloorQuotePage(`OFFICIAL QUOTE - ${floor.toUpperCase()}`, floorTotals);

      });



      doc.addPage();

      const combinedTotals = calculateProjectTotals(scopedRooms, activeSettings, lintelLength, isOptimized);

      renderFloorQuotePage('OFFICIAL QUOTE - COMBINED SUMMARY', combinedTotals);

      activeTotals = combinedTotals;

      activeRooms = scopedRooms;

    } else if (selectedFloor !== 'all' && selectedFloor !== 'separate') {

      const floorRooms = scopedRooms.filter(r => r.name.startsWith(selectedFloor + ':'));

      const floorTotals = calculateProjectTotals(floorRooms, activeSettings, 0, isOptimized);

      renderFloorQuotePage(`OFFICIAL QUOTE - ${selectedFloor.toUpperCase()}`, floorTotals);

      activeTotals = floorTotals;

      activeRooms = floorRooms;

    } else {

      const combinedTotals = calculateProjectTotals(scopedRooms, activeSettings, lintelLength, isOptimized);

      renderFloorQuotePage('OFFICIAL QUOTE', combinedTotals);

      activeTotals = combinedTotals;

      activeRooms = scopedRooms;

    }



    addPdfBackground(doc);



    const { grandTotal } = computePageFinancials(activeTotals);

    const safeSlug = (clientInfo.projectName || invoiceNumber)

      .replace(/[^a-zA-Z0-9_-]+/g, '-')

      .replace(/^-+|-+$/g, '')

      .slice(0, 40);



    doc.save(`SilaPrecast-Quote-${safeSlug}.pdf`);

    if (!overrideBeamType) {

      setInvoiceDialogOpen(false);

    }



    // Save to Admin section

    saveGeneratedQuote(firestore, {

        invoiceNumber,

        clientName: clientInfo.clientName,

        projectName: clientInfo.projectName,

        projectLocation: clientInfo.projectLocation,

        clientContact: clientInfo.clientContact,

        contactPerson: clientInfo.contactPerson,

        grandTotal,

        totals: activeTotals,

        rooms: activeRooms,

        items: {

            blocks: activeTotals.totalBlocks,

            beamsLength: activeTotals.totalInvoiceBeamLength

        }

    }).then(() => {

        saveProject({

            name: clientInfo.projectName,

            clientName: clientInfo.clientName,

            clientContact: clientInfo.clientContact,

            projectLocation: clientInfo.projectLocation,

            contactPerson: clientInfo.contactPerson

        });

    }).catch((err) => {

        console.error(err);

        toast({

            title: "Archiving Failed",

            description: "Quote was downloaded but could not be saved to the database.",

            variant: "destructive",

        });

    });

  };



  const handleDownloadBothQuotes = (clientInfo: ClientInfo, isOptimized: boolean = false) => {

    toast({

      title: "Generating Separate Quotes",

      description: "Creating separate PDF quotes and profit records for Flat Beam and T-Beam systems...",

    });

    

    const primaryColor = '#095388';

    const invoiceDate = new Date().toLocaleDateString('en-GB');

    const baseInvoiceNumber = `SILA-${String(Date.now()).slice(-6)}`;



    // Save records to database for both systems

    const saveQuoteToDatabase = (beamType: 'flat' | 'tbeam', grandTotal: number, activeTotals: any) => {

      const dbInvoiceNumber = `${baseInvoiceNumber}-${beamType.toUpperCase()}`;

      saveGeneratedQuote(firestore, {

          invoiceNumber: dbInvoiceNumber,

          clientName: clientInfo.clientName,

          projectName: clientInfo.projectName,

          projectLocation: clientInfo.projectLocation,

          clientContact: clientInfo.clientContact,

          contactPerson: clientInfo.contactPerson,

          grandTotal,

          totals: activeTotals,

          rooms: rooms,

          items: {

              blocks: activeTotals.totalBlocks,

              beamsLength: activeTotals.totalInvoiceBeamLength

          }

      }).then(() => {

          saveProject({

              name: clientInfo.projectName,

              clientName: clientInfo.clientName,

              clientContact: clientInfo.clientContact,

              projectLocation: clientInfo.projectLocation,

              contactPerson: clientInfo.contactPerson

          });

      }).catch((err) => {

          console.error(err);

      });

    };



    const renderFloorQuotePage = (doc: jsPDF, pageTitle: string, pageTotals: any, currentBeamType: 'flat' | 'tbeam') => {

      addLogoToPdf(doc, primaryColor);

      

      const BLOCK_PRICE = currentBeamType === 'tbeam' ? pricingRates.blockTbeamRate : pricingRates.blockFlatRate;

      const BEAM_PRICE_PER_METER = currentBeamType === 'tbeam' ? pricingRates.beamTbeamRate : pricingRates.beamFlatRate;

      

      const blocksTotal = pageTotals.totalBlocks * BLOCK_PRICE;

      const beamsTotal = pageTotals.totalInvoiceBeamLength * BEAM_PRICE_PER_METER;

      

      let cementTotal = 0;

      let sandTotal = 0;

      let ballastTotal = 0;

      let brcTotal = 0;

      let propsTotal = 0;

      

      const includeExtraMats = clientInfo.beamsAndBlocksOnly === false;

      if (includeExtraMats) {

        cementTotal = pageTotals.totalCementBags * pricingRates.cementRate;

        sandTotal = pageTotals.totalSandTonnes * pricingRates.sandRate;

        ballastTotal = pageTotals.totalBallastTonnes * pricingRates.ballastRate;

        brcTotal = (pageTotals.brc?.rollsNeeded || 0) * pricingRates.brcRate;

        propsTotal = (pageTotals.timber?.totalProps || 0) * pricingRates.propRate;

      }

      

      const grandTotal = blocksTotal + beamsTotal + cementTotal + sandTotal + ballastTotal + brcTotal + propsTotal;



      // --- Header ---

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(11);

      doc.setTextColor(primaryColor);

      doc.text('OFFICIAL QUOTE', 196, 13, { align: 'right' });



      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8);

      doc.setTextColor(95);

      doc.text('Ruiru, Behind Rubis Petrol Station', 196, 18, { align: 'right' });

      doc.text('Tel: +254 185 218 251 | sales@silaprecast.co.ke', 196, 22.5, { align: 'right' });

      doc.text('Web: silaprecast.co.ke', 196, 27, { align: 'right' });



      doc.setDrawColor(220, 220, 220);

      doc.line(14, 31, 196, 31);



      let blockY = 38;

      if (pageTitle && pageTitle !== 'OFFICIAL QUOTE') {

        doc.setFont('helvetica', 'bold');

        doc.setFontSize(10);

        doc.setTextColor(primaryColor);

        doc.text(pageTitle, 14, 37);

        blockY = 44;

      }



      const invoiceToX = 14;

      const shipToX = 110;

      const colW = 86;

      

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(9.5);

      doc.setTextColor(primaryColor);

      doc.text('QUOTE TO', invoiceToX, blockY);

      doc.text('SHIP / SITE TO', shipToX, blockY);



      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8.8);

      doc.setTextColor(50);



      const drawInfoCol = (x: number, yStart: number, items: string[]) => {

        let y = yStart;

        items.forEach((line) => {

          const wrapped = doc.splitTextToSize(line, colW);

          doc.text(wrapped, x, y);

          y += wrapped.length * 4.5 + 0.8;

        });

        return y;

      };



      const displayInvoiceNumber = `${baseInvoiceNumber}-${currentBeamType.toUpperCase()}`;

      const leftY = drawInfoCol(invoiceToX, blockY + 5.5, [

        `Client Name: ${clientInfo.clientName || 'N/A'}`,

        `Project Name: ${clientInfo.projectName || 'N/A'}`,

        `Location: ${clientInfo.projectLocation || 'N/A'}`,

        `Contact: ${clientInfo.clientContact || 'N/A'}`,

      ]);



      const rightY = drawInfoCol(shipToX, blockY + 5.5, [

        `Site Name: ${clientInfo.projectName || 'N/A'}`,

        `Address: ${clientInfo.projectLocation || 'N/A'}`,

        `Contact Person: ${clientInfo.contactPerson || 'N/A'}`,

        `Quote No.: ${displayInvoiceNumber} | Date: ${invoiceDate}`,

      ]);



      const metaY = Math.max(leftY, rightY) - 9;



      const tableRows = [

        [

          currentBeamType === 'tbeam' ? 'Total Invoiced T-Beams (m)' : 'Total Invoiced Beams (m)',

          pageTotals.totalInvoiceBeamLength.toFixed(2),

          BEAM_PRICE_PER_METER.toFixed(2),

          beamsTotal.toFixed(2)

        ],

        [

          currentBeamType === 'tbeam' ? 'Total Blocks for T-Beams (pcs)' : 'Total Blocks (pcs)',

          pageTotals.totalBlocks.toString(),

          BLOCK_PRICE.toFixed(2),

          blocksTotal.toFixed(2)

        ]

      ];



      if (includeExtraMats) {

        tableRows.push([

          'Cement Bags (50kg)',

          pageTotals.totalCementBags.toString(),

          pricingRates.cementRate.toFixed(2),

          cementTotal.toFixed(2)

        ]);

        tableRows.push([

          'River Sand (Tonnes)',

          pageTotals.totalSandTonnes.toFixed(1),

          pricingRates.sandRate.toFixed(2),

          sandTotal.toFixed(2)

        ]);

        tableRows.push([

          'Ballast Aggregate (Tonnes)',

          pageTotals.totalBallastTonnes.toFixed(1),

          pricingRates.ballastRate.toFixed(2),

          ballastTotal.toFixed(2)

        ]);

        tableRows.push([

          'BRC Mesh Rolls',

          (pageTotals.brc?.rollsNeeded || 0).toString(),

          pricingRates.brcRate.toFixed(2),

          brcTotal.toFixed(2)

        ]);

        tableRows.push([

          'Timber Support Props',

          (pageTotals.timber?.totalProps || 0).toString(),

          pricingRates.propRate.toFixed(2),

          propsTotal.toFixed(2)

        ]);

      }



      (doc as any).autoTable({

        head: [['DESCRIPTION', 'QTY / MTRS', 'RATE (KSH)', 'AMOUNT (KSH)']],

        body: tableRows,

        startY: metaY + 15,

        theme: 'grid',

        headStyles: { fillColor: primaryColor, textColor: 255, fontStyle: 'bold' },

        styles: { fontSize: 9, fontStyle: 'bold' },

        columnStyles: {

          1: { halign: 'right' },

          2: { halign: 'right' },

          3: { halign: 'right' },

        }

      });



      let finalY = (doc as any).lastAutoTable.finalY + 9;

      const beamsTonnage = pageTotals.beamsTonnage ?? (pageTotals.totalInvoiceBeamLength * getBeamUnitWeightKg(pageTotals.beamType || settings.beamType)) / 1000;

      const blocksTonnage = pageTotals.blocksTonnage ?? (pageTotals.totalBlocks * getBlockUnitWeightKg(pageTotals.beamType || settings.beamType)) / 1000;

      const approxTonnage = pageTotals.totalTonnage ?? beamsTonnage + blocksTonnage;



      // Clean side-by-side Tonnage & Balance Due Boxes

      doc.setFillColor(246, 245, 242);

      doc.setDrawColor(216, 213, 205);

      doc.roundedRect(14, finalY, 84, 19, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(7.5);

      doc.setTextColor(100, 106, 118);

      doc.text('TOTAL ESTIMATED TONNAGE', 18, finalY + 5.5);

      doc.setFontSize(12);

      doc.setTextColor('#141619');

      doc.text(`${approxTonnage.toFixed(2)} Tonnes`, 18, finalY + 12);

      doc.setFont('helvetica', 'normal');

      doc.setFontSize(7.5);

      doc.setTextColor(90, 96, 108);

      doc.text(`Beams: ${beamsTonnage.toFixed(2)} t   |   Blocks: ${blocksTonnage.toFixed(2)} t`, 18, finalY + 16.8);



      doc.setFillColor(9, 83, 136);

      doc.roundedRect(104, finalY, 92, 19, 2, 2, 'F');

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(7.5);

      doc.setTextColor(210, 230, 245);

      doc.text('BALANCE DUE', 192, finalY + 6, { align: 'right' });

      doc.setFontSize(13);

      doc.setTextColor(255, 255, 255);

      doc.text(`KES ${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 192, finalY + 14, { align: 'right' });



      finalY += 25;

      doc.setFontSize(9.5);

      doc.setFont('helvetica', 'bold');

      doc.setTextColor('#D32F2F');

      doc.text('NB: Transportation of all materials is to be paid for by the customer.', 14, finalY);



      finalY += 15;



      let notesY = finalY + 15;

      doc.setFont('helvetica', 'bold');

      doc.setTextColor(primaryColor);

      doc.text('NOTES', 14, notesY);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(50);

      notesY += 6;



      const printNote = (text: string) => {

        const lines = doc.splitTextToSize(text, 180);

        doc.text(lines, 14, notesY);

        notesY += (lines.length * 4.5) + 2;

      };



      if (includeExtraMats) {

        printNote('1. Material Estimates: Cement, sand, ballast, BRC mesh, and support props costs have been included in the estimated grand total.');

      } else {

        printNote(`1. BRC Mesh: Based on your calculations, you may require ${pageTotals.brc.rollsNeeded} roll(s) of BRC mesh. This is not included in the total.`);

      }

      printNote('2. Payment: All payments for beam and blocks are to be made to Promax Kenya Ltd. Account details will be provided.');

      printNote('3. Terms of Payment: A 50% deposit must be made by the client before materials are processed, and the remainder before materials are disbursed.');

      printNote('4. We provide a technician paid by the client.');

    };



    const renderProfitVariationsPage = (

      doc: jsPDF, 

      flatTotals: any, 

      tbeamTotals: any, 

      flatGrandTotal: number, 

      tbeamGrandTotal: number

    ) => {

      addLogoToPdf(doc, primaryColor);

      let currentY = 50;



      doc.setFontSize(16);

      doc.setFont('helvetica', 'bold');

      doc.setTextColor(primaryColor);

      doc.text('SYSTEM COMPARISON REPORT', 14, currentY);



      currentY += 8;

      doc.setFontSize(10);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(80);

      doc.text(`Client: ${clientInfo.clientName || 'Valued Client'}  |  Project: ${clientInfo.projectName || 'Slab Installation'}  |  Date: ${invoiceDate}`, 14, currentY);



      currentY += 12;



      const flatBeamPrice = pricingRates.beamFlatRate || 520;

      const tbeamPrice = pricingRates.beamTbeamRate || 1200;

      const flatBlockPrice = pricingRates.blockFlatRate || 85;

      const tbeamBlockPrice = pricingRates.blockTbeamRate || 100;



      const flatBeamsCost = flatTotals.totalInvoiceBeamLength * flatBeamPrice;

      const tbeamBeamsCost = tbeamTotals.totalInvoiceBeamLength * tbeamPrice;



      const flatBlocksCost = flatTotals.totalBlocks * flatBlockPrice;

      const tbeamBlocksCost = tbeamTotals.totalBlocks * tbeamBlockPrice;



      const priceDiff = tbeamGrandTotal - flatGrandTotal;



      (doc as any).autoTable({

        startY: currentY,

        head: [['System Feature / Metric', 'Flat Beam System', 'T-Beam System (Heavy Duty)', 'Variation / Difference']],

        body: [

          ['Unit Beam Rate', `KSh ${flatBeamPrice.toLocaleString()} / m`, `KSh ${tbeamPrice.toLocaleString()} / m`, `+KSh ${(tbeamPrice - flatBeamPrice).toLocaleString()} / m`],

          ['Unit Block Rate', `KSh ${flatBlockPrice.toLocaleString()} / pc`, `KSh ${tbeamBlockPrice.toLocaleString()} / pc`, `+KSh ${(tbeamBlockPrice - flatBlockPrice).toLocaleString()} / pc`],

          ['Total Beam Length Required', `${flatTotals.totalInvoiceBeamLength.toFixed(1)} m`, `${tbeamTotals.totalInvoiceBeamLength.toFixed(1)} m`, `${(tbeamTotals.totalInvoiceBeamLength - flatTotals.totalInvoiceBeamLength).toFixed(1)} m`],

          ['Total Hollow Blocks', `${Math.ceil(flatTotals.totalBlocks)} pcs`, `${Math.ceil(tbeamTotals.totalBlocks)} pcs`, `${(Math.ceil(tbeamTotals.totalBlocks) - Math.ceil(flatTotals.totalBlocks))} pcs`],

          ['Total Beams Cost', `KSh ${flatBeamsCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, `KSh ${tbeamBeamsCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, `KSh ${(tbeamBeamsCost - flatBeamsCost).toLocaleString('en-US', { minimumFractionDigits: 2 })}`],

          ['Total Blocks Cost', `KSh ${flatBlocksCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, `KSh ${tbeamBlocksCost.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, `KSh ${(tbeamBlocksCost - flatBlocksCost).toLocaleString('en-US', { minimumFractionDigits: 2 })}`],

          ['ESTIMATED GRAND TOTAL', `KSh ${flatGrandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, `KSh ${tbeamGrandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, `KSh ${priceDiff >= 0 ? '+' : ''}${priceDiff.toLocaleString('en-US', { minimumFractionDigits: 2 })}`],

        ],

        theme: 'striped',

        headStyles: { fillColor: [9, 83, 136], textColor: [255, 255, 255], fontStyle: 'bold' },

        styles: { fontSize: 9, cellPadding: 4 },

        columnStyles: {

          0: { fontStyle: 'bold', cellWidth: 55 },

          1: { cellWidth: 45 },

          2: { cellWidth: 45 },

          3: { fontStyle: 'bold', cellWidth: 45 },

        }

      });



      let finalY = (doc as any).lastAutoTable.finalY + 12;



      doc.setFontSize(11);

      doc.setFont('helvetica', 'bold');

      doc.setTextColor(primaryColor);

      doc.text('COST & STRUCTURAL VARIATION ANALYSIS', 14, finalY);



      finalY += 6;

      doc.setFontSize(9);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(50);

      doc.text(`â€¢ Cost Variation: Customer grand total variation is KSh ${priceDiff >= 0 ? '+' : ''}${priceDiff.toLocaleString('en-US', { minimumFractionDigits: 2 })} between systems.`, 14, finalY);

      finalY += 5;

      doc.text(`â€¢ Structural Recommendation: T-Beam systems feature reinforced ribs suitable for longer spans (>4.2m) or heavier residential loads.`, 14, finalY);

    };



    const selectedFloor = clientInfo.selectedFloor || 'all';



    const uniqueFloors = Array.from(new Set(rooms.map(r => {

      if (r.name.includes(':')) {

        return r.name.split(':')[0].trim();

      }

      return '';

    }).filter(Boolean)));



    const generateAndSavePDF = (beamType: 'flat' | 'tbeam') => {

      const doc = new jsPDF();

      const activeSettings = { ...settings, beamType };

      let activeTotals = calculateProjectTotals(rooms, activeSettings, lintelLength, isOptimized);



      if (selectedFloor === 'separate' && uniqueFloors.length > 1) {

        uniqueFloors.forEach((floor, idx) => {

          if (idx > 0) {

            doc.addPage();

          }

          const floorRooms = rooms.filter(r => r.name.startsWith(floor + ':'));

          const floorTotals = calculateProjectTotals(floorRooms, activeSettings, 0, isOptimized);

          renderFloorQuotePage(doc, `OFFICIAL QUOTE (${beamType.toUpperCase()}) - ${floor.toUpperCase()}`, floorTotals, beamType);

        });



        // Add combined summary page at the end

        doc.addPage();

        const combinedTotals = calculateProjectTotals(rooms, activeSettings, lintelLength, isOptimized);

        renderFloorQuotePage(doc, `OFFICIAL QUOTE (${beamType.toUpperCase()}) - COMBINED SUMMARY`, combinedTotals, beamType);

        activeTotals = combinedTotals;

      } else if (selectedFloor !== 'all' && selectedFloor !== 'separate') {

        const floorRooms = rooms.filter(r => r.name.startsWith(selectedFloor + ':'));

        const floorTotals = calculateProjectTotals(floorRooms, activeSettings, 0, isOptimized);

        renderFloorQuotePage(doc, `OFFICIAL QUOTE (${beamType.toUpperCase()}) - ${selectedFloor.toUpperCase()}`, floorTotals, beamType);

        activeTotals = floorTotals;

      } else {

        const combinedTotals = calculateProjectTotals(rooms, activeSettings, lintelLength, isOptimized);

        renderFloorQuotePage(doc, `OFFICIAL QUOTE (${beamType.toUpperCase()})`, combinedTotals, beamType);

        activeTotals = combinedTotals;

      }



      const BLOCK_PRICE = beamType === 'tbeam' ? pricingRates.blockTbeamRate : pricingRates.blockFlatRate;

      const BEAM_PRICE_PER_METER = beamType === 'tbeam' ? pricingRates.beamTbeamRate : pricingRates.beamFlatRate;

      const blocksTotal = activeTotals.totalBlocks * BLOCK_PRICE;

      const beamsTotal = activeTotals.totalInvoiceBeamLength * BEAM_PRICE_PER_METER;

      

      let cementTotal = 0;

      let sandTotal = 0;

      let ballastTotal = 0;

      let brcTotal = 0;

      let propsTotal = 0;

      if (costEstimationEnabled) {

        cementTotal = activeTotals.totalCementBags * pricingRates.cementRate;

        sandTotal = activeTotals.totalSandTonnes * pricingRates.sandRate;

        ballastTotal = activeTotals.totalBallastTonnes * pricingRates.ballastRate;

        brcTotal = (activeTotals.brc?.rollsNeeded || 0) * pricingRates.brcRate;

        propsTotal = (activeTotals.timber?.totalProps || 0) * pricingRates.propRate;

      }

      const grandTotal = blocksTotal + beamsTotal + cementTotal + sandTotal + ballastTotal + brcTotal + propsTotal;



      addPdfBackground(doc);

      doc.save(`SilaPrecast-Quote-${beamType.toUpperCase()}-${baseInvoiceNumber}.pdf`);



      saveQuoteToDatabase(beamType, grandTotal, activeTotals);

    };



    const chosenScope = clientInfo.beamSystemScope || 'active';



    if (chosenScope === 'both') {

      const doc = new jsPDF();

      const includeExtraMats = clientInfo.beamsAndBlocksOnly === false;



      // 1. T-Beam Calculations & PDF Page

      const tbeamRooms = rooms.map((r) => ({ ...r, beamType: 'tbeam' as const }));

      const tbeamSettings = { ...effectiveSettings, beamType: 'tbeam' as const };

      const tbeamTotals = calculateProjectTotals(tbeamRooms, tbeamSettings, lintelLength, isOptimized);

      const tbeamBeamPrice = pricingRates.beamTbeamRate || 1200;

      const tbeamBlockPrice = pricingRates.blockTbeamRate || 100;

      const tbeamBeamsTotal = tbeamTotals.totalInvoiceBeamLength * tbeamBeamPrice;

      const tbeamBlocksTotal = tbeamTotals.totalBlocks * tbeamBlockPrice;



      let tbeamMatTotal = 0;

      if (includeExtraMats) {

        tbeamMatTotal = (tbeamTotals.totalCementBags * pricingRates.cementRate) +

                        (tbeamTotals.totalSandTonnes * pricingRates.sandRate) +

                        (tbeamTotals.totalBallastTonnes * pricingRates.ballastRate) +

                        ((tbeamTotals.brc?.rollsNeeded || 0) * pricingRates.brcRate) +

                        ((tbeamTotals.timber?.totalProps || 0) * pricingRates.propRate);

      }

      const tbeamGrandTotal = tbeamBeamsTotal + tbeamBlocksTotal + tbeamMatTotal;



      // 2. Flat Beam Calculations & PDF Page

      const flatRooms = rooms.map((r) => ({ ...r, beamType: 'flat' as const }));

      const flatSettings = { ...effectiveSettings, beamType: 'flat' as const };

      const flatTotals = calculateProjectTotals(flatRooms, flatSettings, lintelLength, isOptimized);

      const flatBeamPrice = pricingRates.beamFlatRate || 520;

      const flatBlockPrice = pricingRates.blockFlatRate || 85;

      const flatBeamsTotal = flatTotals.totalInvoiceBeamLength * flatBeamPrice;

      const flatBlocksTotal = flatTotals.totalBlocks * flatBlockPrice;



      let flatMatTotal = 0;

      if (includeExtraMats) {

        flatMatTotal = (flatTotals.totalCementBags * pricingRates.cementRate) +

                       (flatTotals.totalSandTonnes * pricingRates.sandRate) +

                       (flatTotals.totalBallastTonnes * pricingRates.ballastRate) +

                       ((flatTotals.brc?.rollsNeeded || 0) * pricingRates.brcRate) +

                       ((flatTotals.timber?.totalProps || 0) * pricingRates.propRate);

      }

      const flatGrandTotal = flatBeamsTotal + flatBlocksTotal + flatMatTotal;



      // Save both quotes to DB separately

      saveQuoteToDatabase('tbeam', tbeamGrandTotal, tbeamTotals);

      saveQuoteToDatabase('flat', flatGrandTotal, flatTotals);



      // Render T-Beam Quote Page

      renderFloorQuotePage(doc, `OFFICIAL QUOTE (T-BEAM SYSTEM)`, tbeamTotals, 'tbeam');



      // Render Flat Beam Quote Page on a new page

      doc.addPage();

      renderFloorQuotePage(doc, `OFFICIAL QUOTE (FLAT BEAM SYSTEM)`, flatTotals, 'flat');



      // Render Profit Variation & Comparison Summary on a new page

      doc.addPage();

      renderProfitVariationsPage(doc, flatTotals, tbeamTotals, flatGrandTotal, tbeamGrandTotal);



      addPdfBackground(doc);

      doc.save(`SilaPrecast-Quote-BOTH-${baseInvoiceNumber}.pdf`);

    } else {

      const targetType = chosenScope === 'active' ? (settings.beamType || 'flat') : chosenScope;

      generateAndSavePDF(targetType as 'flat' | 'tbeam');

    }

    

    setInvoiceDialogOpen(false);

  };



  const handleDownloadMaterialSchedule = (clientInfo: ClientInfo, isOptimized: boolean = false) => {

    const doc = new jsPDF();

    const primaryColor = '#095388';

    const scheduleDate = new Date().toLocaleDateString('en-GB');

    const scheduleNumber = `MAT-${String(Date.now()).slice(-6)}`;



    const renderFloorMaterialPage = (pageTitle: string, pageTotals: any) => {

      const { totalConcreteVolume, totalCementBags, totalSandTonnes, totalBallastTonnes, brc, lintel, timber, lintelSteel } = pageTotals;

      

      const combinedCementBags = totalCementBags + lintel.cementBags;

      const combinedSandTonnes = totalSandTonnes + lintel.sandTonnes;

      const combinedBallastTonnes = totalBallastTonnes + lintel.ballastTonnes;

      const combinedWetVolume = totalConcreteVolume + lintel.wetVolume;



      addLogoToPdf(doc, primaryColor);

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(10.5);

      doc.setTextColor(primaryColor);

      doc.text('MATERIAL SCHEDULE', 196, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8);

      doc.setTextColor(95);

      doc.text(`Ref: ${scheduleNumber} | Date: ${scheduleDate}`, 196, 18.5, { align: 'right' });

      doc.text('Tel: +254 185 218 251 | sales@silaprecast.co.ke', 196, 23.5, { align: 'right' });

      doc.setDrawColor(220, 220, 220);

      doc.line(14, 31, 196, 31);

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(12);

      doc.setTextColor(primaryColor);

      doc.text(pageTitle, 14, 41);

      

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(10);

      doc.setTextColor(primaryColor);

      doc.text('PROJECT DETAILS', 14, 52);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(50);

      doc.text(`Client: ${clientInfo.clientName}`, 14, 61);

      doc.text(`Project: ${clientInfo.projectName}`, 14, 66);

      doc.text(`Location: ${clientInfo.projectLocation}`, 14, 71);



      doc.text(`Schedule No.: ${scheduleNumber}`, 145, 61);

      doc.text(`Date: ${scheduleDate}`, 145, 66);



      const tableColumn = ['MATERIAL', 'QUANTITY', 'UNIT', 'NOTES'];

      const tableRows = [

        ['Cement (50kg bags)', combinedCementBags, 'bags', 'Includes slab & lintels, plus 10% wastage'],

        ['Sand', combinedSandTonnes.toFixed(2), 'tonnes', 'Includes slab & lintels, plus 10% wastage'],

        ['Ballast / Coarse Aggregate', combinedBallastTonnes.toFixed(2), 'tonnes', 'Includes slab & lintels, plus 10% wastage'],

        ['BRC Mesh A98', brc.rollsNeeded, 'rolls', `For a total slab area of ${pageTotals.totalArea.toFixed(2)} mÂ²`],

        ['Total Wet Concrete Volume', combinedWetVolume.toFixed(3), 'mÂ³', 'Excludes wastage, for mixing reference'],

        [`D${lintelSteel.longitudinal.diameter} Steel Bars`, lintelSteel.longitudinal.barsToOrder, 'pcs', `12m lengths for lintel longitudinals`],

        [`D${lintelSteel.stirrups.diameter} Steel Bars`, lintelSteel.stirrups.barsToOrder, 'pcs', `12m lengths for lintel stirrups`],

        ['3x2 Timber', `${timber.total3x2m.toFixed(2)}m (${timber.total3x2ft.toFixed(2)} ft)`, 'length', `${timber.total3x2pieces} total pieces`],

        ['6x1 Timber', `${timber.total6x1m.toFixed(2)}m (${timber.total6x1ft.toFixed(2)} ft)`, 'length', 'For slab side shuttering'],

        ['Props', timber.totalProps, 'pcs', 'For supporting 3x2 timbers'],

      ];



      (doc as any).autoTable({

        head: [tableColumn],

        body: tableRows,

        startY: 80,

        theme: 'grid',

        headStyles: { fillColor: primaryColor, textColor: 255, fontStyle: 'bold' },

        styles: { fontSize: 10 },

        columnStyles: {

          1: { halign: 'right' },

        }

      });



      let finalY = (doc as any).lastAutoTable.finalY;

      

      finalY += 15;

      doc.setFont('helvetica', 'bold');

      doc.setTextColor(primaryColor);

      doc.text('NOTES', 14, finalY);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(50);

      finalY += 6;

      doc.text('1. All quantities are estimates. Verify with site measurements before ordering.', 14, finalY);

      finalY += 6;

      doc.text('2. This schedule includes materials for the beam & block slab, wall lintels, and timber formwork.', 14, finalY);

      finalY += 6;

      doc.text('3. Steel bar quantities are for lintels only and include 5% wastage. Order standard 12m lengths.', 14, finalY);

    };



    const selectedFloor = clientInfo.selectedFloor || 'all';



    const uniqueFloors = Array.from(new Set(rooms.map(r => {

      if (r.name.includes(':')) {

        return r.name.split(':')[0].trim();

      }

      return '';

    }).filter(Boolean)));



    const activeTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);



    if (selectedFloor === 'separate' && uniqueFloors.length > 1) {

      uniqueFloors.forEach((floor, idx) => {

        if (idx > 0) {

          doc.addPage();

        }

        const floorRooms = rooms.filter(r => r.name.startsWith(floor + ':'));

        const floorTotals = calculateProjectTotals(floorRooms, settings, 0, isOptimized);

        renderFloorMaterialPage(`Materials Schedule - ${floor.toUpperCase()}`, floorTotals);

      });



      // Add combined summary page at the end

      doc.addPage();

      const combinedTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);

      renderFloorMaterialPage('Consolidated Materials Schedule (Combined)', combinedTotals);

    } else if (selectedFloor !== 'all' && selectedFloor !== 'separate') {

      // Single specific floor

      const floorRooms = rooms.filter(r => r.name.startsWith(selectedFloor + ':'));

      const floorTotals = calculateProjectTotals(floorRooms, settings, 0, isOptimized);

      renderFloorMaterialPage(`Materials Schedule - ${selectedFloor.toUpperCase()}`, floorTotals);

    } else {

      // Combined quote (single page)

      const combinedTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);

      renderFloorMaterialPage('Consolidated Materials Schedule', combinedTotals);

    }



    addPdfBackground(doc);

    doc.save(`SilaPrecast & EcoSlabs-Material-Schedule-${scheduleNumber}.pdf`);

    setScheduleDialogOpen(false);

  };



  const handleDownloadPromaxBreakdown = (clientInfo: ClientInfo, isOptimized: boolean = false) => {

    const activeTotals = calculateProjectTotals(rooms, effectiveSettings, lintelLength, isOptimized);

    generatePromaxPdf({

      clientInfo: {

        projectName: clientInfo.projectName || 'Project',

        projectLocation: clientInfo.projectLocation || 'N/A',

        clientName: clientInfo.clientName || 'Valued Client',

        beamType: activeTotals.beamType || effectiveSettings.beamType

      },

      totals: activeTotals,

      perRoomCalculations: activeTotals.perRoomCalculations || []

    });

    setBreakdownDialogOpen(false);

  };

  

  const handleDownloadAggregatedBreakdown = (clientInfo: ClientInfo, isOptimized: boolean = false) => {

    const doc = new jsPDF();

    const primaryColor = '#095388';

    const reportDate = new Date().toLocaleDateString('en-GB');

    const reportNumber = `AGGR-${String(Date.now()).slice(-6)}`;



    const renderFloorAggregatedPage = (pageTitle: string, pageRooms: Room[], pageTotals: any) => {

      addLogoToPdf(doc, primaryColor);

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(10.5);

      doc.setTextColor(primaryColor);

      doc.text('AGGREGATED BREAKDOWN', 196, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8);

      doc.setTextColor(95);

      doc.text(`Ref: ${reportNumber} | Date: ${reportDate}`, 196, 18.5, { align: 'right' });

      doc.text('Tel: +254 185 218 251 | sales@silaprecast.co.ke', 196, 23.5, { align: 'right' });

      doc.setDrawColor(220, 220, 220);

      doc.line(14, 31, 196, 31);

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(12);

      doc.setTextColor(primaryColor);

      doc.text(pageTitle, 14, 41);

      

      doc.setFontSize(10);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(50);

      doc.text(`Project Name: ${clientInfo.projectName}`, 14, 55);

      doc.text(`Client: ${clientInfo.clientName}`, 14, 60);

      doc.text(`Date: ${reportDate}`, 14, 65);



      let currentY = 75;

      

      const pageAggBreakdown = getAggregatedRoomBreakdown(pageRooms, settings, isOptimized);



      pageAggBreakdown.forEach(group => {

          if (currentY > 240) {

              doc.addPage();

              addLogoToPdf(doc, primaryColor);

              currentY = 35;

          }

          doc.setFont('helvetica', 'bold');

          doc.setFontSize(11);

          doc.setTextColor(primaryColor);

          doc.text(`Room Size: ${group.shorter.toFixed(2)} m Ã— ${group.longer.toFixed(2)} m â€” Count: ${group.roomCount} rooms`, 14, currentY);

          currentY += 6;



          const body = [

              [`Beams:`, `${group.beamLengthEach.toFixed(2)} m Ã— ${group.beamsPerRoom} beams Ã— ${group.roomCount} rooms`],

              [`Total beams (group):`, `${group.totalBeams} beams`],

              [`Total beam length (group):`, `${group.totalBeamLength.toFixed(2)} m`],

              [],

              [`Blocks:`, `${group.blocksPerRoom} pcs Ã— ${group.roomCount} rooms`],

              [`Total blocks (group):`, `${group.totalBlocks} pcs`],

          ];

          

          (doc as any).autoTable({

              startY: currentY,

              body: body,

              theme: 'plain',

              styles: { fontSize: 9, cellPadding: 1, overflow: 'linebreak' },

              columnStyles: {

                  0: { fontStyle: 'bold', cellWidth: 70 },

                  1: { cellWidth: 'auto' }

              },

          });

          currentY = (doc as any).lastAutoTable.finalY;

          doc.setDrawColor(220);

          doc.line(14, currentY + 3, 196, currentY + 3);

          currentY += 8;

      });



      if (currentY > 230) {

        doc.addPage();

        addLogoToPdf(doc, primaryColor);

        currentY = 35;

      }



      doc.setFont('helvetica', 'bold');

      doc.setFontSize(12);

      doc.setTextColor(primaryColor);

      doc.text('PROJECT TOTALS (ACTUALS)', 14, currentY);

      currentY += 6;



      const totalBeams = pageAggBreakdown.reduce((sum, g) => sum + g.totalBeams, 0);

      const totalBeamLength = pageAggBreakdown.reduce((sum, g) => sum + g.totalBeamLength, 0);

      const totalBlocks = pageAggBreakdown.reduce((sum, g) => sum + g.totalBlocks, 0);



      const totalsBody = [

          ['Total distinct room sizes:', `${pageAggBreakdown.length}`],

          ['Total beams (all groups):', `${totalBeams} beams`],

          ['Total beam length (all):', `${totalBeamLength.toFixed(2)} m`],

          ['Total blocks (all):', `${totalBlocks} pcs`],

      ];



      (doc as any).autoTable({

          startY: currentY,

          body: totalsBody,

          theme: 'plain',

          styles: { fontSize: 10, cellPadding: 1 },

          columnStyles: {

              0: { fontStyle: 'bold', cellWidth: 70 },

              1: { cellWidth: 'auto' }

          }

      });

    };



    const selectedFloor = clientInfo.selectedFloor || 'all';



    const uniqueFloors = Array.from(new Set(rooms.map(r => {

      if (r.name.includes(':')) {

        return r.name.split(':')[0].trim();

      }

      return '';

    }).filter(Boolean)));



    const activeTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);



    if (selectedFloor === 'separate' && uniqueFloors.length > 1) {

      uniqueFloors.forEach((floor, idx) => {

        if (idx > 0) {

          doc.addPage();

        }

        const floorRooms = rooms.filter(r => r.name.startsWith(floor + ':'));

        const floorTotals = calculateProjectTotals(floorRooms, settings, 0, isOptimized);

        renderFloorAggregatedPage(`Aggregated Breakdown - ${floor.toUpperCase()}`, floorRooms, floorTotals);

      });



      // Add combined summary page at the end

      doc.addPage();

      const combinedTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);

      renderFloorAggregatedPage('Aggregated Breakdown - COMBINED SUMMARY', rooms, combinedTotals);

    } else if (selectedFloor !== 'all' && selectedFloor !== 'separate') {

      // Single specific floor

      const floorRooms = rooms.filter(r => r.name.startsWith(selectedFloor + ':'));

      const floorTotals = calculateProjectTotals(floorRooms, settings, 0, isOptimized);

      renderFloorAggregatedPage(`Aggregated Breakdown - ${selectedFloor.toUpperCase()}`, floorRooms, floorTotals);

    } else {

      // Combined (single page)

      const combinedTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);

      renderFloorAggregatedPage('Aggregated Beams & Blocks Breakdown', rooms, combinedTotals);

    }



    addPdfBackground(doc);

    doc.save(`SilaPrecast & EcoSlabs-Aggregated-Report-${reportNumber}.pdf`);

    setAggregatedDialogOpen(false);

  };

    

  const handleDownloadTimberSchedule = (clientInfo: ClientInfo, isOptimized: boolean = false) => {

    const doc = new jsPDF();

    const primaryColor = '#095388';

    const reportDate = new Date().toLocaleDateString('en-GB');

    const reportNumber = `TIMBER-${String(Date.now()).slice(-6)}`;

    

    const activeBeamPrice = settings.beamType === 'tbeam' ? (pricingRates.beamTbeamRate || 1200) : (pricingRates.beamFlatRate || 545);

    const activePerRoomCalcs = rooms.map((r) => {

      const roomCalcs = calcRoomBlocksAndBeams(r.length, r.width, settings, activeBeamPrice, r.name, isOptimized);

      const concreteCalcs = calcConcrete(roomCalcs, settings);

      const brcCalcs = calcBRC(concreteCalcs.area, settings);

      const timberCalcs = calcTimberAndProps(r, settings);

      return { room: r, roomCalcs, concreteCalcs, brcCalcs, timberCalcs };

    });



    const renderFloorTimberPage = (pageTitle: string, pageRooms: Room[], pageTotals: any) => {

      addLogoToPdf(doc, primaryColor);

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(10.5);

      doc.setTextColor(primaryColor);

      doc.text('TIMBER & PROPS SCHEDULE', 196, 13, { align: 'right' });

      doc.setFont('helvetica', 'normal');

      doc.setFontSize(8);

      doc.setTextColor(95);

      doc.text(`Ref: ${reportNumber} | Date: ${reportDate}`, 196, 18.5, { align: 'right' });

      doc.text('Tel: +254 185 218 251 | sales@silaprecast.co.ke', 196, 23.5, { align: 'right' });

      doc.setDrawColor(220, 220, 220);

      doc.line(14, 31, 196, 31);

      doc.setFont('helvetica', 'bold');

      doc.setFontSize(12);

      doc.setTextColor(primaryColor);

      doc.text(pageTitle, 14, 41);



      doc.setFontSize(10);

      doc.setFont('helvetica', 'normal');

      doc.setTextColor(50);

      doc.text(`Project: ${clientInfo.projectName}`, 14, 55);

      doc.text(`Date: ${reportDate}`, 14, 60);



      let currentY = 70;



      pageRooms.forEach((r) => {

          const p = activePerRoomCalcs.find(pr => pr.room.id === r.id);

          if (!p) return;



          if (currentY > 240) { 

              doc.addPage();

              addLogoToPdf(doc, primaryColor);

              currentY = 35;

          }



          doc.setFont('helvetica', 'bold');

          doc.setFontSize(11);

          doc.setTextColor(primaryColor);

          doc.text(`${p.room.name} (${p.room.width}m x ${p.room.length}m)`, 14, currentY);

          currentY += 6;



          const body = [

              ['3x2 Timbers', `${p.timberCalcs.pieces3x2} pcs Ã— ${p.timberCalcs.lengthEach3x2.toFixed(2)}m = ${p.timberCalcs.total3x2m.toFixed(2)}m (${p.timberCalcs.total3x2ft.toFixed(2)} ft)`],

              ['6x1 Timbers', `Perimeter ${p.timberCalcs.perimeter.toFixed(2)}m = ${p.timberCalcs.total6x1m.toFixed(2)}m (${p.timberCalcs.total6x1ft.toFixed(2)} ft)`],

          ];



          (doc as any).autoTable({

              startY: currentY,

              body: body,

              theme: 'plain',

              styles: { fontSize: 9, cellPadding: 1, overflow: 'linebreak' },

              columnStyles: {

                  0: { fontStyle: 'bold', cellWidth: 40 },

                  1: { cellWidth: 'auto' }

              },

          });

          

          currentY = (doc as any).lastAutoTable.finalY + 4;

      });



      if (currentY > 230) { 

          doc.addPage();

          addLogoToPdf(doc, primaryColor);

          currentY = 35;

      }



      doc.setFont('helvetica', 'bold');

      doc.setFontSize(13);

      doc.setTextColor(primaryColor);

      doc.text('PROJECT TOTALS', 14, currentY);

      currentY += 8;



      const totalsBody = [

          ['Total 3x2 Pieces', `${pageTotals.timber.total3x2pieces} pcs`],

          ['Total 3x2 Length', `${pageTotals.timber.total3x2m.toFixed(2)}m (${pageTotals.timber.total3x2ft.toFixed(2)} ft)`],

          [],

          ['Total 6x1 Length', `${pageTotals.timber.total6x1m.toFixed(2)}m (${pageTotals.timber.total6x1ft.toFixed(2)} ft)`],

          [],

          ['Total Props Required', `${pageTotals.timber.totalProps} pcs`],

      ];



       (doc as any).autoTable({

          startY: currentY,

          body: totalsBody,

          theme: 'plain',

          styles: { fontSize: 9, cellPadding: 1 },

          columnStyles: {

              0: { fontStyle: 'bold', cellWidth: 60 },

              1: { cellWidth: 'auto', halign: 'right' }

          },

      });

    };



    const selectedFloor = clientInfo.selectedFloor || 'all';



    const uniqueFloors = Array.from(new Set(rooms.map(r => {

      if (r.name.includes(':')) {

        return r.name.split(':')[0].trim();

      }

      return '';

    }).filter(Boolean)));



    const activeTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);



    if (selectedFloor === 'separate' && uniqueFloors.length > 1) {

      uniqueFloors.forEach((floor, idx) => {

        if (idx > 0) {

          doc.addPage();

        }

        const floorRooms = rooms.filter(r => r.name.startsWith(floor + ':'));

        const floorTotals = calculateProjectTotals(floorRooms, settings, 0, isOptimized);

        renderFloorTimberPage(`Timber Schedule - ${floor.toUpperCase()}`, floorRooms, floorTotals);

      });



      // Add combined summary page at the end

      doc.addPage();

      const combinedTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);

      renderFloorTimberPage('Timber Schedule - COMBINED SUMMARY', rooms, combinedTotals);

    } else if (selectedFloor !== 'all' && selectedFloor !== 'separate') {

      // Single specific floor

      const floorRooms = rooms.filter(r => r.name.startsWith(selectedFloor + ':'));

      const floorTotals = calculateProjectTotals(floorRooms, settings, 0, isOptimized);

      renderFloorTimberPage(`Timber Schedule - ${selectedFloor.toUpperCase()}`, floorRooms, floorTotals);

    } else {

      // Combined (single page)

      const combinedTotals = calculateProjectTotals(rooms, settings, lintelLength, isOptimized);

      renderFloorTimberPage('Timber & Props Schedule', rooms, combinedTotals);

    }



    addPdfBackground(doc);

    doc.save(`Timber-Props-Schedule-${reportNumber}.pdf`);

    setTimberScheduleOpen(false);

  };





  const [quoteState, setQuoteState] = useState<QuoteState>({});

  const [isQuoteResultOpen, setQuoteResultOpen] = useState(false);



  async function handleQuoteFormSubmit(formData: FormData) {

    const result = await handleGenerateQuote(formData);

    setQuoteState(result);

    if (result.data) {

        toast({ title: 'Success', description: result.message });

        setQuoteResultOpen(true);

    } else if (result.error) {

        toast({ title: 'Quote Error', description: result.error, variant: 'destructive' });

    }

  }



  const handleDocumentDownload = (

    docType: 'invoice' | 'material' | 'promax' | 'aggregated' | 'timber'

  ) => {

    // We always open the dialogs so that the user can confirm client details AND choose the floor scope!

    if (docType === 'invoice') setInvoiceDialogOpen(true);

    else if (docType === 'material') setScheduleDialogOpen(true);

    else if (docType === 'promax') setBreakdownDialogOpen(true);

    else if (docType === 'aggregated') setAggregatedDialogOpen(true);

    else if (docType === 'timber') setTimberScheduleOpen(true);

  };





  return (

    <>

      <Card className="rounded-[6px] border border-[#E4E2DC] shadow-none overflow-hidden bg-white">

        <CardHeader className="bg-[#FAF9F7] p-5 border-b border-[#E4E2DC]">

          <CardTitle className="font-headline text-base font-semibold text-[#141619]">

            Project Exports &amp; Saved Schedules

          </CardTitle>

          <CardDescription className="text-xs text-[#6E7480]">

            Download official PDF quotations, material schedules, or save your project to return later.

          </CardDescription>

        </CardHeader>

        <CardContent className="p-5 grid grid-cols-2 md:grid-cols-3 gap-3">

          <Button variant="outline" className="w-full h-10 rounded-[4px] bg-white border-[#D8D5CD] text-[#141619] hover:bg-[#F6F5F2] font-medium text-xs" onClick={handleCreateNew}>

            <FilePlus className="mr-1.5 h-4 w-4 text-[#6E7480]" /> New Project

          </Button>



          <LoadProjectDialog />



          <Button className="w-full h-10 rounded-[4px] bg-[#141619] hover:bg-[#272B30] text-white font-medium text-xs shadow-none" onClick={handleSaveClick}>

            <Save className="mr-1.5 h-4 w-4" />

            {loadedProjectId ? 'Update Project' : 'Save Project'}

          </Button>

          

          <Button id="real-invoice-btn" className="w-full h-10 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white font-medium shadow-none text-xs" onClick={() => handleDocumentDownload('invoice')}>

            <Download className="mr-1.5 h-4 w-4" /> Download Quote PDF

          </Button>





          <Dialog>

            <DialogTrigger asChild>

              <Button variant="outline" className="w-full h-10 rounded-[4px] bg-white border-[#D8D5CD] text-[#141619] hover:bg-[#F6F5F2] font-medium text-xs">

                <FileText className="mr-1.5 h-4 w-4 text-[#095388]" /> Regional Cost Summary

              </Button>

            </DialogTrigger>

            <DialogContent>

               <form action={handleQuoteFormSubmit}>

                  <DialogHeader>

                    <DialogTitle className="text-[#141619]">Generate Regional Cost Summary</DialogTitle>

                    <DialogDescription>

                      Enter your county or town to prepare a localized supply cost estimate based on your calculated quantities.

                    </DialogDescription>

                  </DialogHeader>

                  <div className="my-4">

                    {uniqueFloors.length > 0 && (

                      <div className="mb-4">

                        <Label htmlFor="aiQuoteFloor" className="text-[#141619] font-medium">Select Floor Scope</Label>

                        <select

                          id="aiQuoteFloor"

                          className="flex h-10 w-full rounded-[4px] border border-[#D8D5CD] bg-white px-3 py-2 text-sm mt-1"

                          value={aiQuoteFloor}

                          onChange={(e) => setAiQuoteFloor(e.target.value)}

                        >

                          <option value="all">All Floors (Combined)</option>

                          {uniqueFloors.map(floor => (

                            <option key={floor} value={floor}>{floor} Only</option>

                          ))}

                        </select>

                      </div>

                    )}

                    <Label htmlFor="region" className="text-[#141619] font-medium">Site Location / County</Label>

                    <Input id="region" name="region" placeholder="e.g., Nairobi, Kenya" required/>

                    {quoteState?.error && <p className="text-sm text-destructive mt-1">{quoteState.error}</p>}

                  </div>

                  <input type="hidden" name="blocks" value={activeQuoteTotals.totalBlocks} />

                  <input type="hidden" name="beamLength" value={activeQuoteTotals.totalInvoiceBeamLength} />

                  <input type="hidden" name="brcRolls" value={activeQuoteTotals.brc.rollsNeeded} />

                  <DialogFooter>

                     <DialogClose asChild><Button type="button" variant="secondary">Cancel</Button></DialogClose>

                     <SubmitButton className="bg-[#095388] hover:bg-[#073F68] text-white">Generate Summary</SubmitButton>

                  </DialogFooter>

               </form>

            </DialogContent>

          </Dialog>

        </CardContent>

      </Card>



      <Dialog open={isQuoteResultOpen} onOpenChange={setQuoteResultOpen}>

        <DialogContent>

          <DialogHeader>

            <DialogTitle>Your Generated Quote</DialogTitle>

            <DialogDescription>

              Here is the estimated quote based on your project details and region.

            </DialogDescription>

          </DialogHeader>

          <div className="my-4 rounded-md border bg-muted p-4">

            <Textarea

                readOnly

                value={quoteState.data?.quote || 'No quote available.'}

                className="h-64 font-code text-sm"

            />

          </div>

          <DialogFooter>

            <Button onClick={() => setQuoteResultOpen(false)}>Close</Button>

          </DialogFooter>

        </DialogContent>

      </Dialog>



      <ClientInfoDialog

        open={isInvoiceDialogOpen}

        onOpenChange={setInvoiceDialogOpen}

        onGenerateClick={(clientInfo) => handleDownloadInvoice(clientInfo, true)}

        title="Download Customer Quote"

        description="Please confirm or update the client details for the quote."

        showBeamSelector={true}

      />

      <ClientInfoDialog

        open={isScheduleDialogOpen}

        onOpenChange={setScheduleDialogOpen}

        onGenerateClick={(clientInfo) => handleDownloadMaterialSchedule(clientInfo, true)}

        title="Download Material Schedule"

        description="Please confirm or update the client details for the schedule."

      />

      <ClientInfoDialog

        open={isBreakdownDialogOpen}

        onOpenChange={setBreakdownDialogOpen}

        onGenerateClick={(clientInfo) => handleDownloadPromaxBreakdown(clientInfo, true)}

        title="Download Promax Breakdown Report"

        description="Please confirm or update the project details for the manufacturing report."

      />

       <ClientInfoDialog

        open={isAggregatedDialogOpen}

        onOpenChange={setAggregatedDialogOpen}

        onGenerateClick={(clientInfo) => handleDownloadAggregatedBreakdown(clientInfo, true)}

        title="Download Aggregated Report"

        description="Please confirm or update the client details for the report."

      />

      <ClientInfoDialog

        open={isTimberScheduleOpen}

        onOpenChange={setTimberScheduleOpen}

        onGenerateClick={(clientInfo) => handleDownloadTimberSchedule(clientInfo, true)}

        title="Download Timber & Props Schedule"

        description="Please confirm or update the project details for the timber report."

      />



      <Dialog open={isAuthDialogOpen} onOpenChange={setAuthDialogOpen}>

        <DialogContent className="sm:max-w-[420px] rounded-2xl p-6 border-slate-200 bg-white">

          <DialogHeader className="text-center space-y-2">

            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto text-primary">

              <Save size={24} />

            </div>

            <DialogTitle className="font-headline text-xl font-black text-slate-900">

              Sign In to Save Project

            </DialogTitle>

            <DialogDescription className="text-xs text-slate-400">

              Create an account or sign in to save your structural slab dimensions, load them later, or sync across devices.

            </DialogDescription>

          </DialogHeader>



          <div className="flex flex-col gap-3 py-4">

            <Button 

              type="button" 

              onClick={handleGoogleSignIn}

              className="w-full h-11 bg-white hover:bg-slate-50 text-slate-700 font-bold border border-slate-200 rounded-xl flex items-center justify-center gap-2.5 shadow-sm transition-all"

            >

              <svg className="w-4 h-4" viewBox="0 0 24 24">

                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />

                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />

                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />

                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />

              </svg>

              Sign In with Google

            </Button>

            

            <div className="relative flex items-center justify-center my-1">

              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>

              <span className="relative bg-white px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Or</span>

            </div>



            <Button

              type="button"

              variant="outline"

              onClick={handleContinueAsGuest}

              className="w-full h-11 border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"

            >

              Save as Guest (No Sign-in)

            </Button>

          </div>

        </DialogContent>

      </Dialog>



      <Dialog open={isSaveDialogOpen} onOpenChange={setSaveDialogOpen}>

        <DialogContent>

          <DialogHeader>

            <DialogTitle>{loadedProjectId ? 'Update Project Details' : 'Save New Project'}</DialogTitle>

            <DialogDescription>

                {loadedProjectId 

                    ? 'Update the name and client details for this project.'

                    : 'Enter the project and client details. A unique ID will be generated to access it later.'

                }

            </DialogDescription>

          </DialogHeader>

          <div className="space-y-4 py-4">

            <div className="space-y-2">

                <Label htmlFor="projectName">Project Name <span className="text-red-500">*</span></Label>

                <Input id="projectName" required value={projectDetails.name} onChange={e => setProjectDetails(prev => ({...prev, name: e.target.value}))} placeholder="e.g., Karen Residential"/>

            </div>

             <div className="grid grid-cols-2 gap-4">

                <div className="space-y-2">

                    <Label htmlFor="clientName">Client Name</Label>

                    <Input id="clientName" value={projectDetails.clientName} onChange={e => setProjectDetails(prev => ({...prev, clientName: e.target.value}))} placeholder="e.g., John Doe" />

                </div>

                <div className="space-y-2">

                    <Label htmlFor="clientContact">Client Contact</Label>

                    <Input id="clientContact" value={projectDetails.clientContact} onChange={e => setProjectDetails(prev => ({...prev, clientContact: e.target.value}))} placeholder="e.g., +254 7..."/>

                </div>

            </div>

            <div className="space-y-2">

                <Label htmlFor="projectLocation">Project Location <span className="text-red-500">*</span></Label>

                <Input id="projectLocation" required value={projectDetails.projectLocation} onChange={e => setProjectDetails(prev => ({...prev, projectLocation: e.target.value}))} placeholder="e.g., Karen, Nairobi" />

            </div>

            <div className="space-y-2">

                <Label htmlFor="contactPerson">Site Contact Person</Label>

                <Input id="contactPerson" value={projectDetails.contactPerson} onChange={e => setProjectDetails(prev => ({...prev, contactPerson: e.target.value}))} placeholder="e.g., Site Foreman" />

            </div>

          </div>

          <DialogFooter>

            <DialogClose asChild>

              <Button type="button" variant="secondary">Cancel</Button>

            </DialogClose>

            <Button onClick={async () => {

                if (!projectDetails.name.trim() || !projectDetails.projectLocation.trim()) {

                    toast({ title: 'Validation Error', description: 'Both Project Name and Location are required.', variant: 'destructive' });

                    return;

                }

                const newId = await saveProject(projectDetails);

                if (newId && !loadedProjectId) {

                  router.push(`/project/${newId}`);

                }

                setSaveDialogOpen(false);

            }}>

              {loadedProjectId ? 'Update Project' : 'Save Project'}

            </Button>

          </DialogFooter>

        </DialogContent>

      </Dialog>

      

      

    </>

  );

}

