'use client';

import { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit, doc, updateDoc, addDoc, setDoc, onSnapshot, serverTimestamp, where, getDocs, deleteDoc } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
    Loader2,
    Briefcase,
    FileText,
    LayoutDashboard,
    Calendar,
    Search,
    TrendingUp,
    Layers,
    History,
    Download,
    Activity,
    MapPin,
    Image as ImageIcon,
    UserCheck,
    User,
    Edit,
    Trash2,
    Eye,
    X,
    FileSpreadsheet,
    Plus,
    Check,
    SlidersHorizontal,
    DollarSign,
    MoreVertical,
    BarChart3,
    Sparkles,
    PlayCircle,
    Flame,
    CalendarClock,
    PhoneCall,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { format, isToday, isYesterday, isThisWeek } from 'date-fns';
import { useCalculator } from '@/context/calculator-context';
import { generateQuotePdf, generatePromaxPdf, generateProfitRequestPdf, generateMaterialSchedulePdf, generateTechnicalLayoutPdf, exportLayoutSheetToPdf } from '@/lib/pdf-utils';
import { calcRoomBlocksAndBeams, calculateProjectTotals, calcBilledBlocks, DEFAULTS } from '@/lib/calculator';
import { calculatePromaxSettlement } from '@/lib/promax-settlement';
import { markProjectAsRunning } from '@/lib/project-finance-sync';
import { DEFAULT_GOOGLE_ADS_CONFIG, type GoogleAdsConfig } from '@/lib/google-ads';
import { PromaxSettlementPanel } from '@/components/admin/promax-settlement-panel';
import { PerSqmPricingPanel } from '@/components/admin/per-sqm-pricing-panel';
import { RoomLayoutVisualizer } from '@/components/silacalc/room-layout-visualizer';
import { AdminSidebar, type AdminSection } from '@/components/admin/admin-sidebar';

const TabLoader = () => (
    <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm font-medium">
        <Loader2 className="h-5 w-5 animate-spin text-[#095388]" /> Loading module…
    </div>
);
const CadLayingPlanModal = dynamic(() => import('@/components/silacalc/cad-laying-plan-modal').then(m => m.CadLayingPlanModal), { ssr: false });
const StaffManagement = dynamic(() => import('@/components/admin/staff-management').then(m => m.StaffManagement), { ssr: false, loading: TabLoader });
const FinanceManagement = dynamic(() => import('@/components/admin/finance-management').then(m => m.FinanceManagement), { ssr: false, loading: TabLoader });
const InvestorManagement = dynamic(() => import('@/components/admin/investor-management').then(m => m.InvestorManagement), { ssr: false, loading: TabLoader });
const PortfolioManagement = dynamic(() => import('@/components/admin/portfolio-management').then(m => m.PortfolioManagement), { ssr: false, loading: TabLoader });
const ProductManagement = dynamic(() => import('@/components/admin/product-management').then(m => m.ProductManagement), { ssr: false, loading: TabLoader });
const PartnerManagement = dynamic(() => import('@/components/admin/partner-management').then(m => m.PartnerManagement), { ssr: false, loading: TabLoader });
const MarketingAiManagement = dynamic(() => import('@/components/admin/marketing-ai-management').then(m => m.MarketingAiManagement), { ssr: false, loading: TabLoader });
const WhatsAppAiInbox = dynamic(() => import('@/components/admin/whatsapp-ai-inbox').then(m => m.WhatsAppAiInbox), { ssr: false, loading: TabLoader });
const HotDealsPanel = dynamic(() => import('@/components/admin/hot-deals-panel').then(m => m.HotDealsPanel), { ssr: false, loading: TabLoader });
const GrowthMarketingPlan = dynamic(() => import('@/components/admin/growth-marketing-plan').then(m => m.GrowthMarketingPlan), { ssr: false, loading: TabLoader });
const AdminProjectEditorModal = dynamic(() => import('@/components/admin/admin-project-editor-modal').then(m => m.AdminProjectEditorModal), { ssr: false });
const AdminOperationsAiModal = dynamic(() => import('@/components/admin/admin-operations-ai-modal').then(m => m.AdminOperationsAiModal), { ssr: false });
import { useToast } from '@/hooks/use-toast';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function AdminDashboardPage() {
    const [activeSection, setActiveSection] = useState<AdminSection>('overview');
    const [financeSubTab, setFinanceSubTab] = useState('overview');
    const [searchQuery, setSearchQuery] = useState('');
    const [projectStatusFilter, setProjectStatusFilter] = useState('running');
    const [selectedProject, setSelectedProject] = useState<any>(null);
    const [isLayoutViewOpen, setIsLayoutViewOpen] = useState(false);
    const [isCadPlanOpen, setIsCadPlanOpen] = useState(false);
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    const [adminName, setAdminName] = useState('Admin');

    const [isAdminEditorOpen, setIsAdminEditorOpen] = useState(false);
    const [adminEditorProject, setAdminEditorProject] = useState<any>(null);
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);

    const [deletingProject, setDeletingProject] = useState<any>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);

    const PAGE_SIZE = 12;
    const [displayLimit, setDisplayLimit] = useState(PAGE_SIZE);

    const router = useRouter();
    const firestore = useFirestore();
    const { totals: currentTotals, pricingRates, updatePricingRates } = useCalculator();
    const { toast } = useToast();

    const [tempRates, setTempRates] = useState<any>({
        beamFlatRate: 520,
        beamTbeamRate: 1200,
        blockFlatRate: 85,
        blockTbeamRate: 100,
        promaxTbeamBuyRate: 900,
        promaxFlatBuyRate: 500,
        wallPanelRate: 900,
        wallPanelBuyRate: 650,
        wallPanelProfitMarginPercentage: 0,
        wallPanelWeightKgPerM: 50,
        hColumnRate: 3500,
        cChannelRate: 1100,
        cementRate: 800,
        sandRate: 3000,
        ballastRate: 3200,
        brcRate: 25000,
        propRate: 500,
        profitMarginPercentage: 15,
        flatProfitMarginPercentage: 15,
        tbeamProfitMarginPercentage: 15,
    });

    const [tempAdsConfig, setTempAdsConfig] = useState<GoogleAdsConfig>({ ...DEFAULT_GOOGLE_ADS_CONFIG });
    const [tempSalesAlertEmail, setTempSalesAlertEmail] = useState('simonmaina4927@gmail.com');
    const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
    const [hotDealsSummary, setHotDealsSummary] = useState<any[]>([]);

    useEffect(() => {
        if (!firestore) return;
        const hdQuery = query(collection(firestore, 'sales_activities'), where('channel', '==', 'hot_deal'));
        const unsubDeals = onSnapshot(
            hdQuery,
            (snap) => {
                const items: any[] = [];
                snap.forEach((d) => items.push({ ...d.data(), id: d.id }));
                items.sort((a, b) => {
                    const aAppt = a.appointmentDate ? 0 : 1;
                    const bAppt = b.appointmentDate ? 0 : 1;
                    if (aAppt !== bAppt) return aAppt - bAppt;
                    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
                });
                setHotDealsSummary(items.filter((x) => x.status !== 'lost' && x.status !== 'closed_won'));
            },
            () => {}
        );
        return () => unsubDeals();
    }, [firestore]);

    useEffect(() => {
        if (!firestore) return;
        const adsRef = doc(firestore, 'settings', 'ads');
        const unsubAds = onSnapshot(
            adsRef,
            (snap) => {
                if (snap.exists()) {
                    const data = snap.data() as Partial<GoogleAdsConfig>;
                    setTempAdsConfig({
                        awId: data.awId || DEFAULT_GOOGLE_ADS_CONFIG.awId,
                        quoteDownloadLabel: data.quoteDownloadLabel || '',
                        inspectionRequestLabel: data.inspectionRequestLabel || '',
                        whatsappClickLabel: data.whatsappClickLabel || '',
                        phoneCallLabel: data.phoneCallLabel || '',
                    });
                }
            },
            () => {}
        );
        const emailRef = doc(firestore, 'settings', 'email');
        const unsubEmail = onSnapshot(
            emailRef,
            (snap) => {
                if (snap.exists() && snap.data()?.salesAlertEmail) {
                    setTempSalesAlertEmail(String(snap.data()?.salesAlertEmail));
                }
            },
            () => {}
        );
        return () => {
            unsubAds();
            unsubEmail();
        };
    }, [firestore]);

    useEffect(() => {
        if (pricingRates) {
            const fallbackMargin = pricingRates.profitMarginPercentage ?? 15;
            setTempRates({
                ...pricingRates,
                beamFlatRate: pricingRates.beamFlatRate ?? 520,
                blockFlatRate: pricingRates.blockFlatRate ?? 85,
                promaxTbeamBuyRate: pricingRates.promaxTbeamBuyRate ?? 900,
                promaxFlatBuyRate: pricingRates.promaxFlatBuyRate ?? 500,
                wallPanelRate: pricingRates.wallPanelRate ?? 900,
                wallPanelBuyRate: pricingRates.wallPanelBuyRate ?? 650,
                wallPanelProfitMarginPercentage: pricingRates.wallPanelProfitMarginPercentage ?? 0,
                wallPanelWeightKgPerM: pricingRates.wallPanelWeightKgPerM ?? 50,
                hColumnRate: (pricingRates as any).hColumnRate ?? 3500,
                cChannelRate: (pricingRates as any).cChannelRate ?? 1100,
                profitMarginPercentage: fallbackMargin,
                flatProfitMarginPercentage: pricingRates.flatProfitMarginPercentage ?? fallbackMargin,
                tbeamProfitMarginPercentage: pricingRates.tbeamProfitMarginPercentage ?? fallbackMargin,
            });
        }
    }, [pricingRates]);

    const handleSaveRates = async () => {
        const parseMargin = (val: any, fb: number) =>
            val !== '' && val !== undefined && !isNaN(Number(val)) ? Number(val) : fb;
        const flatMargin = parseMargin(tempRates.flatProfitMarginPercentage, 15);
        const tbeamMargin = parseMargin(tempRates.tbeamProfitMarginPercentage, 15);
        const wallPanelMargin = parseMargin(tempRates.wallPanelProfitMarginPercentage, 0);
        const nextPayload = {
            beamFlatRate: Number(tempRates.beamFlatRate) || 520,
            beamTbeamRate: Number(tempRates.beamTbeamRate) || 1200,
            blockFlatRate: Number(tempRates.blockFlatRate) || 85,
            blockTbeamRate: Number(tempRates.blockTbeamRate) || 100,
            promaxTbeamBuyRate: Number(tempRates.promaxTbeamBuyRate) || 900,
            promaxFlatBuyRate: Number(tempRates.promaxFlatBuyRate) || 500,
            wallPanelRate: Number(tempRates.wallPanelRate) || 900,
            wallPanelBuyRate: Number(tempRates.wallPanelBuyRate) || 650,
            wallPanelProfitMarginPercentage: wallPanelMargin,
            wallPanelWeightKgPerM: Number(tempRates.wallPanelWeightKgPerM) || 50,
            hColumnRate: Number(tempRates.hColumnRate) || 3500,
            cChannelRate: Number(tempRates.cChannelRate) || 1100,
            cementRate: Number(tempRates.cementRate) || 800,
            sandRate: Number(tempRates.sandRate) || 3000,
            ballastRate: Number(tempRates.ballastRate) || 3200,
            brcRate: Number(tempRates.brcRate) || 25000,
            propRate: Number(tempRates.propRate) || 500,
            profitMarginPercentage: flatMargin,
            flatProfitMarginPercentage: flatMargin,
            tbeamProfitMarginPercentage: tbeamMargin,
        };

        // Build concise change summary so WhatsApp AI & Admin AI immediately note what changed
        const changes: string[] = [];
        if (pricingRates) {
            if (Number(pricingRates.beamFlatRate) !== nextPayload.beamFlatRate)
                changes.push(`Flat Beam: KES ${nextPayload.beamFlatRate}/m`);
            if (Number(pricingRates.beamTbeamRate) !== nextPayload.beamTbeamRate)
                changes.push(`T-Beam: KES ${nextPayload.beamTbeamRate}/m`);
            if (Number(pricingRates.blockFlatRate) !== nextPayload.blockFlatRate)
                changes.push(`Flat Block: KES ${nextPayload.blockFlatRate}`);
            if (Number(pricingRates.blockTbeamRate) !== nextPayload.blockTbeamRate)
                changes.push(`T-Beam Block: KES ${nextPayload.blockTbeamRate}`);
            if (Number(pricingRates.wallPanelRate ?? 900) !== nextPayload.wallPanelRate)
                changes.push(`Wall Panels: KES ${nextPayload.wallPanelRate}/m`);
            if (Number((pricingRates as any).hColumnRate ?? 3500) !== nextPayload.hColumnRate)
                changes.push(`H-Columns: KES ${nextPayload.hColumnRate}/pc`);
            if (Number((pricingRates as any).cChannelRate ?? 1100) !== nextPayload.cChannelRate)
                changes.push(`C-Channels: KES ${nextPayload.cChannelRate}/pc`);
            if (Number(pricingRates.flatProfitMarginPercentage ?? pricingRates.profitMarginPercentage ?? 15) !== flatMargin)
                changes.push(`Flat Margin: ${flatMargin}%`);
            if (Number(pricingRates.tbeamProfitMarginPercentage ?? pricingRates.profitMarginPercentage ?? 15) !== tbeamMargin)
                changes.push(`T-Beam Margin: ${tbeamMargin}%`);
            if (Number(pricingRates.wallPanelProfitMarginPercentage ?? 0) !== wallPanelMargin)
                changes.push(`Wall Panel Margin: ${wallPanelMargin}%`);
        }

        await updatePricingRates({
            ...nextPayload,
            ...(changes.length > 0 ? { lastChangeSummary: changes.join(' · ') } : {}),
            updatedAt: new Date().toISOString(),
        });
        if (firestore) {
            await setDoc(
                doc(firestore, 'settings', 'ads'),
                {
                    awId: (tempAdsConfig.awId || DEFAULT_GOOGLE_ADS_CONFIG.awId).trim(),
                    quoteDownloadLabel: (tempAdsConfig.quoteDownloadLabel || '').trim(),
                    inspectionRequestLabel: (tempAdsConfig.inspectionRequestLabel || '').trim(),
                    whatsappClickLabel: (tempAdsConfig.whatsappClickLabel || '').trim(),
                    phoneCallLabel: (tempAdsConfig.phoneCallLabel || '').trim(),
                    updatedAt: serverTimestamp(),
                },
                { merge: true }
            );
            await setDoc(
                doc(firestore, 'settings', 'email'),
                {
                    salesAlertEmail: tempSalesAlertEmail.trim() || 'simonmaina4927@gmail.com',
                    fromEmail: 'sales@silaprecast.co.ke',
                    updatedAt: serverTimestamp(),
                },
                { merge: true }
            );
        }
        setIsPricingModalOpen(false);
    };

    const handleSendTestEmail = async () => {
        setIsSendingTestEmail(true);
        try {
            const res = await fetch('/api/send-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'test',
                    to: tempSalesAlertEmail.trim() || 'simonmaina4927@gmail.com',
                }),
            });
            const data = await res.json();
            if (res.ok && data.ok) {
                toast({
                    title: 'Test Email Sent',
                    description: `Delivered from sales@silaprecast.co.ke to ${Array.isArray(data.to) ? data.to.join(', ') : tempSalesAlertEmail}.`,
                });
            } else {
                toast({
                    title: 'Email Send Failed',
                    description: data.error || 'Could not send test email via Resend.',
                    variant: 'destructive',
                });
            }
        } catch (err: any) {
            toast({
                title: 'Network Error',
                description: err?.message || 'Failed to call email service.',
                variant: 'destructive',
            });
        } finally {
            setIsSendingTestEmail(false);
        }
    };

    useEffect(() => {
        const storedAuth = sessionStorage.getItem('sila-admin-auth');
        if (!storedAuth) {
            router.push('/admin/login');
            return;
        }
        if (storedAuth === btoa('Sila4927')) {
            setIsSuperAdmin(true);
            setAdminName('Super Admin');
        } else {
            try {
                const parsed = JSON.parse(storedAuth);
                if (parsed.role === 'admin' || parsed.role === 'staff') {
                    setIsSuperAdmin(parsed.role === 'admin');
                    setAdminName(parsed.name || 'Administrator');
                } else {
                    router.push('/admin/login');
                }
            } catch {
                router.push('/admin/login');
            }
        }
    }, [router]);

    const handleLogout = () => {
        sessionStorage.removeItem('sila-admin-auth');
        router.replace('/admin/login');
    };

    const [projectFetchLimit, setProjectFetchLimit] = useState(50);
    const [quoteFetchLimit, setQuoteFetchLimit] = useState(50);

    const staffQuery = useMemoFirebase(
        () => query(collection(firestore, 'staff'), orderBy('createdAt', 'desc'), limit(50)),
        [firestore]
    );
    const { data: staffList } = useCollection<any>(staffQuery);

    const projectsQuery = useMemoFirebase(
        () => query(collection(firestore, 'projects'), orderBy('createdAt', 'desc'), limit(projectFetchLimit)),
        [firestore, projectFetchLimit]
    );
    const { data: projects, isLoading: projectsLoading } = useCollection<any>(projectsQuery);

    const invoicesQuery = useMemoFirebase(
        () => query(collection(firestore, 'quotes'), orderBy('createdAt', 'desc'), limit(quoteFetchLimit)),
        [firestore, quoteFetchLimit]
    );
    const { data: invoices, isLoading: invoicesLoading } = useCollection<any>(invoicesQuery);

    const financesQuery = useMemoFirebase(
        () => query(collection(firestore, 'finances'), orderBy('createdAt', 'desc'), limit(100)),
        [firestore]
    );
    const { data: finances } = useCollection<any>(financesQuery);

    const getProjectName = (proj: any) => {
        const raw = proj?.name?.trim();
        if (!raw || raw.toLowerCase() === 'na' || raw.toLowerCase() === 'n/a') return 'Unnamed project';
        return raw;
    };

    const getProjectLocation = (proj: any) => {
        const raw = (proj?.projectLocation || proj?.location)?.trim();
        if (!raw || raw.toLowerCase() === 'na' || raw.toLowerCase() === 'n/a') return 'Location not specified';
        return raw;
    };

    const handleDownloadSavedQuote = (inv: any) => {
        generateQuotePdf({
            invoiceNumber: inv.invoiceNumber,
            clientInfo: {
                clientName: inv.clientName || 'N/A',
                projectName: inv.projectName || 'N/A',
                projectLocation: inv.projectLocation || 'N/A',
                clientContact: inv.clientContact || 'N/A',
                contactPerson: inv.contactPerson || 'N/A'
            },
            totals: inv.totals,
            perRoomCalculations: inv.rooms || [],
            discountType: inv.discountType || 'none',
            discountValue: inv.discountValue || 0,
            paymentMethods: inv.paymentMethods || [],
            customPaymentNotes: inv.customPaymentNotes || '',
            clientChangeRequestNotes: inv.clientChangeRequestNotes || '',
            beamsAndBlocksOnly: true,
            pricingRates: inv.pricingRates || pricingRates,
        });
    };

    const handleDownloadPromax = (proj: any) => {
        const settlement = calculatePromaxSettlement(proj, pricingRates);
        generatePromaxPdf({
            clientInfo: {
                projectName: getProjectName(proj),
                projectLocation: getProjectLocation(proj),
                clientName: proj.clientName || 'Valued Client',
                beamType: settlement.beamType,
            },
            totals: settlement.calculatedTotals,
            perRoomCalculations: settlement.calculatedTotals.perRoomCalculations || [],
        });
    };

    const filteredProjects = useMemo(() => {
        return (projects || []).filter((p: any) => {
            const name = getProjectName(p).toLowerCase();
            const client = (p.clientName || '').toLowerCase();
            const loc = getProjectLocation(p).toLowerCase();
            const q = searchQuery.toLowerCase();
            const matchesSearch = name.includes(q) || client.includes(q) || loc.includes(q);
            if (!matchesSearch) return false;
            const pStatus = p.status || 'pending';
            if (projectStatusFilter === 'all') return true;
            return pStatus === projectStatusFilter;
        }).sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    }, [projects, searchQuery, projectStatusFilter]);

    const handleMarkProjectRunning = async (proj: any) => {
        if (!firestore || !proj?.id) return;
        try {
            const { settlement } = await markProjectAsRunning(firestore, proj, pricingRates);
            setSelectedProject((prev: any) =>
                prev && prev.id === proj.id
                    ? { ...prev, status: 'running', profit: Number(settlement.totalNetDue.toFixed(2)) }
                    : prev
            );
            toast({
                title: 'Project Marked Running & Finances Uploaded',
                description: `"${getProjectName(proj)}" is now Running. KES ${settlement.totalNetDue.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} automatically added to Finances.`,
            });
        } catch (err) {
            console.error('Failed to mark project running:', err);
            toast({
                title: 'Error',
                description: 'Could not mark project as running or upload finances.',
                variant: 'destructive',
            });
        }
    };

    const handleDeleteProject = async () => {
        if (!deletingProject) return;
        setIsDeleting(true);
        try {
            await deleteDoc(doc(firestore, 'projects', deletingProject.id));
            toast({ title: 'Project Deleted', description: 'Project removed successfully.' });
            setDeletingProject(null);
        } catch (err) {
            toast({ title: 'Error', description: 'Could not delete project.', variant: 'destructive' });
        } finally {
            setIsDeleting(false);
        }
    };

    const handleExportProfitReport = () => {
        if (!projects || projects.length === 0) { toast({ title: 'No Data', description: 'No projects to export.' }); return; }
        let csv = 'data:text/csv;charset=utf-8,Project Name,Client Name,Location,Status,Profit (KSh),Created At\n';
        projects.forEach((p: any) => {
            csv += `"${getProjectName(p).replace(/"/g, '""')}","${(p.clientName || 'N/A').replace(/"/g, '""')}","${getProjectLocation(p).replace(/"/g, '""')}",${p.status || 'pending'},${p.profit || 0},${p.createdAt?.seconds ? format(new Date(p.createdAt.seconds * 1000), 'yyyy-MM-dd HH:mm') : 'N/A'}\n`;
        });
        const link = document.createElement('a');
        link.setAttribute('href', encodeURI(csv));
        link.setAttribute('download', `sila_profit_report_${format(new Date(), 'yyyy-MM-dd')}.csv`);
        document.body.appendChild(link); link.click(); document.body.removeChild(link);
        toast({ title: 'Exported', description: 'CSV profit report downloaded.' });
    };

    const handleDownloadQuotesCSV = () => {
        if (!invoices || invoices.length === 0) { toast({ title: 'No Quotes', description: 'No quotes to export.' }); return; }
        let csv = 'data:text/csv;charset=utf-8,Invoice #,Client Name,Project Name,Grand Total (KSh),Date\n';
        invoices.forEach((inv: any) => {
            csv += `"${(inv.invoiceNumber || '').replace(/"/g, '""')}","${(inv.clientName || 'N/A').replace(/"/g, '""')}","${(inv.projectName || 'N/A').replace(/"/g, '""')}",${inv.grandTotal || 0},${inv.createdAt?.seconds ? format(new Date(inv.createdAt.seconds * 1000), 'yyyy-MM-dd') : 'N/A'}\n`;
        });
        const link = document.createElement('a');
        link.setAttribute('href', encodeURI(csv));
        link.setAttribute('download', `sila_quotes_${format(new Date(), 'yyyy-MM-dd')}.csv`);
        document.body.appendChild(link); link.click(); document.body.removeChild(link);
        toast({ title: 'Exported', description: 'Quotes CSV downloaded.' });
    };

    const analytics = useMemo(() => {
        const all = projects || [];
        const running = all.filter((p: any) => (p.status || 'pending') === 'running').length;
        const expected = all.filter((p: any) => (p.status || 'pending') === 'expected').length;
        const pending = all.filter((p: any) => (p.status || 'pending') === 'pending').length;
        const finishedProjectsList = all.filter((p: any) => (p.status || 'pending') === 'finished' || (p.status || 'pending') === 'paid');
        const finished = finishedProjectsList.length;
        
        // Total Revenue reads directly from the live Finances ledger (clean slate starting from running projects)
        const totalRevenue = (finances || []).reduce((sum: number, f: any) => {
            const amt = Number(f.amount) || 0;
            if (f.type === 'income') return sum + amt;
            if (f.type === 'loan_repayment' && f.status === 'approved') return sum + amt;
            return sum;
        }, 0);

        const invList = invoices || [];
        const totalQuotesValue = invList.reduce((sum: number, inv: any) => sum + (inv.grandTotal || 0), 0);
        const avgProjectValue = invList.length > 0 ? totalQuotesValue / invList.length : 0;

        // Track Promax settlement balances across projects with settlements or running status
        const promaxReceivables = all
            .filter((p: any) => p.promaxSettlement || p.status === 'running')
            .map((p: any) => {
                const s = calculatePromaxSettlement(p, pricingRates);
                return { project: p, settlement: s };
            })
            .filter((item) => item.settlement.remainingBalanceOwed > 1 || item.settlement.totalPaidByPromax > 0)
            .sort((a, b) => b.settlement.remainingBalanceOwed - a.settlement.remainingBalanceOwed);

        const totalPromaxOwed = promaxReceivables.reduce(
            (sum, item) => sum + Math.max(0, item.settlement.remainingBalanceOwed),
            0
        );

        return {
            running,
            expected,
            pending,
            finished,
            totalRevenue,
            avgProjectValue,
            totalProjects: all.length,
            promaxReceivables,
            totalPromaxOwed,
        };
    }, [projects, invoices, finances, pricingRates]);

    const renderOverview = () => (
        <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight font-headline">Operations Overview</h1>
                    <p className="text-slate-500 text-sm mt-1">SilaPrecast & EcoSlabs operations, project statistics, and financial health.</p>
                </div>
                {(projectsLoading || invoicesLoading) && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#095388] bg-sky-50 border border-sky-200 px-3 py-1 rounded-full">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Syncing latest records…
                    </span>
                )}
            </div>

            {/* Stat Cards with Solid Colored Backgrounds */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* Total Revenue Card - Solid Emerald */}
                <Card className="bg-emerald-600 text-white border-0 rounded-2xl shadow-sm hover:shadow-lg transition-all">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-emerald-100 font-bold text-xs uppercase tracking-wider flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><TrendingUp size={15} className="text-emerald-200" /> Total Paid Revenue</span>
                            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                        </CardDescription>
                        <CardTitle className="text-2xl font-black text-white tabular-nums mt-1.5">
                            KSh {analytics.totalRevenue.toLocaleString()}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-emerald-100/90 font-medium">Live income from running projects &amp; finances ledger</p>
                    </CardContent>
                </Card>

                {/* Saved Projects Card - Solid Blue */}
                <Card className="bg-blue-600 text-white border-0 rounded-2xl shadow-sm hover:shadow-lg transition-all">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-blue-100 font-bold text-xs uppercase tracking-wider flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><Layers size={15} className="text-blue-200" /> Saved Projects</span>
                            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                        </CardDescription>
                        <CardTitle className="text-2xl font-black text-white tabular-nums mt-1.5">
                            {analytics.totalProjects}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-blue-100/90 font-medium">{analytics.running} running · {analytics.pending} pending · {analytics.finished} finished</p>
                    </CardContent>
                </Card>

                {/* Historical Quotes Card - Solid Purple */}
                <Card className="bg-purple-600 text-white border-0 rounded-2xl shadow-sm hover:shadow-lg transition-all">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-purple-100 font-bold text-xs uppercase tracking-wider flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><History size={15} className="text-purple-200" /> Historical Quotes</span>
                            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                        </CardDescription>
                        <CardTitle className="text-2xl font-black text-white tabular-nums mt-1.5">
                            {invoices?.length || 0}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-purple-100/90 font-medium">Avg value: KSh {Math.round(analytics.avgProjectValue).toLocaleString()}</p>
                    </CardContent>
                </Card>

                {/* Active Session Profit Card - Solid Amber */}
                <Card className="bg-amber-500 text-slate-950 border-0 rounded-2xl shadow-sm hover:shadow-lg transition-all">
                    <CardHeader className="pb-2">
                        <CardDescription className="text-amber-950 font-bold text-xs uppercase tracking-wider flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><Activity size={15} className="text-amber-950" /> Active Session Profit</span>
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-950 animate-pulse" />
                        </CardDescription>
                        <CardTitle className="text-2xl font-black text-slate-950 tabular-nums mt-1.5">
                            KSh {currentTotals.totalProjectProfit.toLocaleString()}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-amber-950/80 font-bold">Live calculator state profit</p>
                    </CardContent>
                </Card>
            </div>

            {/* Promax Settlement Receivables Panel */}
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                            <DollarSign size={18} className="text-[#095388]" /> Promax Settlement Tracker
                        </h2>
                        <p className="text-xs text-slate-500">
                            Automatic profit calculation (unit price spreads + extra metres less 16% VAT + block commissions) minus payouts received.
                        </p>
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-[#095388] text-white text-right shrink-0">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-white/80 block">Total Owed by Promax</span>
                        <span className="font-mono text-lg font-black">
                            KES {analytics.totalPromaxOwed.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                </div>
                {analytics.promaxReceivables.length > 0 ? (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                        {analytics.promaxReceivables.slice(0, 6).map(({ project, settlement }) => (
                            <div key={project.id} className="p-3 bg-white hover:bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div className="min-w-0">
                                    <p className="font-bold text-slate-900 truncate">{getProjectName(project)}</p>
                                    <p className="text-[11px] text-slate-500">
                                        {project.clientName || 'Client'} &middot; Sale: KES {settlement.netClientSale.toLocaleString('en-KE', { maximumFractionDigits: 0 })} &middot; Paid: KES {settlement.totalPaidByPromax.toLocaleString('en-KE', { maximumFractionDigits: 0 })}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <div className="text-right">
                                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Balance Owed</span>
                                        <span className="font-mono font-black text-sm text-[#095388]">
                                            KES {settlement.remainingBalanceOwed.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                    </div>
                                    <Button
                                        size="sm"
                                        onClick={() => setSelectedProject(project)}
                                        className="h-8 text-xs font-bold bg-[#095388] hover:bg-[#073F68] text-white rounded-lg"
                                    >
                                        Settle / Bargain
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-slate-500 italic">Open any project under Projects to configure negotiated rates or record Promax payments.</p>
                )}
            </Card>

            {/* Live Single-Beam Price Per m² & Profit Floor Panel */}
            <PerSqmPricingPanel
                rates={pricingRates}
                onOpenRatesModal={() => setIsPricingModalOpen(true)}
                onApplyRates={(patch) => {
                    setTempRates((prev: any) => ({ ...prev, ...patch }));
                    setIsPricingModalOpen(true);
                }}
            />

            {/* Hot Deals & Upcoming Appointments Live Strip */}
            {hotDealsSummary.length > 0 && (
                <Card className="bg-gradient-to-r from-orange-50 via-amber-50/70 to-white border border-orange-200 rounded-2xl p-4 sm:p-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Flame size={18} className="text-orange-600" />
                            Hot Slab Deals &amp; Booked Appointments ({hotDealsSummary.length})
                        </h2>
                        <Button
                            size="sm"
                            onClick={() => setActiveSection('hot_deals')}
                            className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs h-8 rounded-xl"
                        >
                            Open Full Pipeline &rarr;
                        </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {hotDealsSummary.slice(0, 6).map((deal: any) => (
                            <div
                                key={deal.id}
                                className="bg-white border border-orange-200/80 rounded-xl p-3 flex flex-col justify-between gap-2 shadow-2xs"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-xs text-slate-900 truncate">{deal.clientName}</span>
                                        {deal.appointmentDate ? (
                                            <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] font-black shrink-0">
                                                <CalendarClock className="h-3 w-3 mr-1" /> {deal.appointmentDate}
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline" className="text-[10px] font-bold text-orange-700 border-orange-200 bg-orange-50 shrink-0">
                                                {deal.priority === 'urgent' ? 'URGENT' : 'HOT'}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-600 mt-1 truncate">
                                        {deal.location || 'Kenya'}{deal.areaSqm ? ` · ${deal.areaSqm} m²` : ''}{deal.estimatedValueKes ? ` · KES ${Number(deal.estimatedValueKes).toLocaleString('en-KE')}` : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 pt-1">
                                    <a
                                        href={`tel:+${String(deal.phone || '').replace(/\D/g, '')}`}
                                        className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                                    >
                                        <PhoneCall className="h-3 w-3" /> Call
                                    </a>
                                    <button
                                        onClick={() => setActiveSection('hot_deals')}
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-[11px]"
                                    >
                                        Manage
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Quick Actions Panel */}
            <Card className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <BarChart3 size={18} className="text-[#095388]" /> Management Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                    <Button onClick={handleExportProfitReport} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl gap-2 shadow-sm w-full">
                        <Download size={14} /> Export Profit Report
                    </Button>
                    <Button onClick={handleDownloadQuotesCSV} className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs h-10 rounded-xl gap-2 shadow-sm w-full">
                        <FileSpreadsheet size={14} /> Export Quotes CSV
                    </Button>
                    <Button onClick={() => setActiveSection('projects')} className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-10 rounded-xl gap-2 shadow-sm w-full">
                        <Layers size={14} /> Manage Projects
                    </Button>
                    <Button onClick={() => setActiveSection('finances')} className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-10 rounded-xl gap-2 shadow-sm w-full">
                        <DollarSign size={14} /> Financial Tracking
                    </Button>
                </div>
            </Card>

            {/* Status Breakdown Cards */}
            <div>
                <h2 className="text-base font-bold text-slate-900 mb-3">Project Status Distribution</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {[
                        { label: 'Running Projects', value: analytics.running, color: 'bg-blue-600 text-white border-0' },
                        { label: 'Expected (Deposit)', value: analytics.expected, color: 'bg-purple-600 text-white border-0' },
                        { label: 'Pending Projects', value: analytics.pending, color: 'bg-amber-500 text-slate-950 border-0' },
                        { label: 'Finished Projects', value: analytics.finished, color: 'bg-emerald-600 text-white border-0' },
                    ].map(item => (
                        <div key={item.label} className={`rounded-2xl border p-4 sm:p-5 text-center shadow-sm ${item.color}`}>
                            <p className="text-2xl sm:text-3xl font-black">{item.value}</p>
                            <p className="text-xs font-bold mt-1 uppercase tracking-wider">{item.label}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );

    const renderProjects = () => (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight font-headline">Projects</h1>
                    <p className="text-slate-500 text-sm mt-1">Manage and edit all client construction project records.</p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                    <Button
                        onClick={() => setIsAiModalOpen(true)}
                        className="bg-gradient-to-r from-sky-600 to-amber-500 hover:from-sky-700 hover:to-amber-600 text-white font-bold text-xs h-10 px-4 rounded-xl gap-2 shadow-sm transition-all"
                    >
                        <Sparkles size={15} /> SILA AI Assistant
                    </Button>
                    <Button
                        onClick={() => { setAdminEditorProject(null); setIsAdminEditorOpen(true); }}
                        className="bg-[#095388] hover:bg-[#07426c] text-white font-bold text-xs h-10 px-4 rounded-xl gap-2 shadow-sm"
                    >
                        <Plus size={15} /> New Project &amp; Quote
                    </Button>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 p-3 rounded-2xl shadow-2xs">
                <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl">
                    {['running', 'expected', 'pending', 'finished', 'all'].map(s => (
                        <button
                            key={s}
                            onClick={() => setProjectStatusFilter(s)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                projectStatusFilter === s
                                    ? s === 'running' ? 'bg-blue-600 text-white shadow-2xs'
                                    : s === 'expected' ? 'bg-purple-600 text-white shadow-2xs'
                                    : s === 'pending' ? 'bg-amber-500 text-slate-950 shadow-2xs'
                                    : s === 'finished' ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'bg-slate-800 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {s === 'all' ? `All (${projects?.length || 0})` : s === 'expected' ? 'Expected' : s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 sm:max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                        placeholder="Search projects by name, client, location…"
                        className="pl-9 pr-8 text-xs h-9 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 rounded-xl focus-visible:ring-1 focus-visible:ring-primary"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Projects list grouped by date */}
            <div className="space-y-8">
                {(() => {
                    const groups: Record<string, any[]> = { 'Today': [], 'Yesterday': [], 'This Week': [], 'Earlier': [] };
                    const visible = filteredProjects.slice(0, displayLimit);
                    visible.forEach((proj: any) => {
                        let label = 'Earlier';
                        if (proj.createdAt?.seconds) {
                            const d = new Date(proj.createdAt.seconds * 1000);
                            if (isToday(d)) label = 'Today';
                            else if (isYesterday(d)) label = 'Yesterday';
                            else if (isThisWeek(d, { weekStartsOn: 1 })) label = 'This Week';
                        }
                        groups[label].push(proj);
                    });

                    if (filteredProjects.length === 0) {
                        return (
                            <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                                <Layers className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                                <p className="text-sm font-semibold text-slate-600">No projects found</p>
                                <p className="text-xs text-slate-400 mt-1">Try adjusting your status filter or search query.</p>
                            </div>
                        );
                    }

                    return (
                        <>
                            {Object.entries(groups).filter(([, list]) => list.length > 0).map(([label, groupProjects]) => (
                                <div key={label} className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                                            {label}
                                        </h3>
                                        <div className="h-px flex-grow bg-slate-200" />
                                        <Badge variant="secondary" className="text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                            {groupProjects.length} {groupProjects.length === 1 ? 'project' : 'projects'}
                                        </Badge>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                        {groupProjects.map((proj: any) => {
                                            const status = proj.status || 'pending';
                                            const name = getProjectName(proj);
                                            const location = getProjectLocation(proj);
                                            
                                            // Full solid status-based card colors
                                            const cardBg = status === 'running'
                                                ? 'bg-blue-600 text-white border-0 hover:bg-blue-700'
                                                : status === 'expected'
                                                ? 'bg-purple-600 text-white border-0 hover:bg-purple-700'
                                                : status === 'finished'
                                                ? 'bg-emerald-600 text-white border-0 hover:bg-emerald-700'
                                                : 'bg-amber-500 text-slate-950 border-0 hover:bg-amber-600';

                                            const isAmber = status === 'pending';

                                            return (
                                                <Card key={proj.id} className={`group ${cardBg} shadow-sm hover:shadow-lg transition-all rounded-2xl overflow-hidden flex flex-col justify-between`}>
                                                    <div>
                                                        <CardHeader className={`border-b ${isAmber ? 'border-amber-600/30 bg-amber-600/10' : 'border-white/10 bg-white/10'} p-4`}>
                                                            <div className="flex justify-between items-start gap-2">
                                                                <div className="space-y-0.5 min-w-0">
                                                                    <CardTitle className={`text-base font-black truncate ${isAmber ? 'text-slate-950' : 'text-white'}`}>
                                                                        {name}
                                                                    </CardTitle>
                                                                    <CardDescription className={`text-xs truncate ${isAmber ? 'text-slate-900/80 font-semibold' : 'text-white/80'}`}>
                                                                        {proj.clientName || 'No client name'}
                                                                    </CardDescription>
                                                                </div>
                                                                <Badge className={
                                                                    isAmber
                                                                        ? 'bg-slate-950 text-white border-0 text-[10px] font-bold shrink-0'
                                                                        : 'bg-white text-slate-900 border-0 text-[10px] font-bold shrink-0'
                                                                }>
                                                                    {status === 'expected' ? 'EXPECTED' : status.toUpperCase()}
                                                                </Badge>
                                                            </div>
                                                        </CardHeader>
                                                        <CardContent className="p-4 space-y-2.5">
                                                            <div className={`flex items-center gap-2 text-xs font-semibold ${isAmber ? 'text-slate-950' : 'text-white/90'}`}>
                                                                <MapPin size={14} className="shrink-0 opacity-80" />
                                                                <span className="truncate">{location}</span>
                                                            </div>
                                                            <div className={`flex items-center gap-2 text-xs font-semibold ${isAmber ? 'text-slate-950' : 'text-white/90'}`}>
                                                                <Layers size={14} className="shrink-0 opacity-80" />
                                                                <span>{proj.rooms?.length || 0} Rooms / Slab Areas</span>
                                                            </div>
                                                            {proj.planData?.imageUri && (
                                                                <div className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg w-fit ${isAmber ? 'bg-slate-950/10 text-slate-950 border border-slate-950/20' : 'bg-white/20 text-white border border-white/20'}`}>
                                                                    <Sparkles size={13} />
                                                                    <span>AI Floor Plan Attached</span>
                                                                </div>
                                                            )}
                                                            {proj.leadSource === 'meta_whatsapp_ad' && (
                                                                <div className={`flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-lg w-fit ${isAmber ? 'bg-slate-950/15 text-slate-950 border border-slate-950/20' : 'bg-white/20 text-white border border-white/25'}`}>
                                                                    <span>Meta Ad → WhatsApp AI</span>
                                                                </div>
                                                            )}
                                                            {(proj.leadSource === 'whatsapp_ai' || proj.leadSource === 'whatsapp_ai_simulator') && (
                                                                <div className={`flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-lg w-fit ${isAmber ? 'bg-slate-950/15 text-slate-950 border border-slate-950/20' : 'bg-white/20 text-white border border-white/25'}`}>
                                                                    <span>WhatsApp AI Closer</span>
                                                                </div>
                                                            )}
                                                            {proj.leadSource === 'google_ads' && (
                                                                <div className={`flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-lg w-fit ${isAmber ? 'bg-slate-950/15 text-slate-950 border border-slate-950/20' : 'bg-white/20 text-white border border-white/25'}`}>
                                                                    <span>Google Ads Lead</span>
                                                                </div>
                                                            )}
                                                            <div className={`flex items-center gap-2 text-xs font-semibold ${isAmber ? 'text-slate-950/80' : 'text-white/80'}`}>
                                                                <Calendar size={13} className="shrink-0" />
                                                                <span>
                                                                    {proj.createdAt?.seconds
                                                                        ? (isToday(new Date(proj.createdAt.seconds * 1000))
                                                                            ? `Today, ${format(new Date(proj.createdAt.seconds * 1000), 'h:mm a')}`
                                                                            : isYesterday(new Date(proj.createdAt.seconds * 1000))
                                                                                ? `Yesterday, ${format(new Date(proj.createdAt.seconds * 1000), 'h:mm a')}`
                                                                                : format(new Date(proj.createdAt.seconds * 1000), 'MMM d, yyyy'))
                                                                        : 'Date N/A'}
                                                                </span>
                                                            </div>
                                                        </CardContent>
                                                    </div>

                                                    {/* Card footer — 3 primary actions + overflow dropdown */}
                                                    <CardFooter className="bg-slate-50/60 border-t p-3 flex gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="flex-1 bg-white hover:bg-slate-100 font-bold text-[11px] h-8 text-slate-700 border-slate-200"
                                                            onClick={() => setSelectedProject(proj)}
                                                            title="View Details"
                                                        >
                                                            <Eye size={12} className="mr-1 text-slate-500" /> View
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200 font-bold text-[11px] h-8"
                                                            onClick={() => { setAdminEditorProject(proj); setIsAdminEditorOpen(true); }}
                                                            title="Edit Rooms, Bargain & AI Plan Reader"
                                                        >
                                                            <Edit size={12} className="mr-1 text-sky-600" /> Edit
                                                        </Button>
                                                        {status !== 'running' && status !== 'finished' && (
                                                            <Button
                                                                size="sm"
                                                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] h-8 px-2.5"
                                                                onClick={() => handleMarkProjectRunning(proj)}
                                                                title="Mark as Running & Auto-Upload Finances"
                                                            >
                                                                <PlayCircle size={12} className="mr-1" /> Running
                                                            </Button>
                                                        )}
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="bg-white hover:bg-slate-100 text-slate-600 border-slate-200 font-bold h-8 w-8 p-0"
                                                                    title="More actions"
                                                                >
                                                                    <MoreVertical size={14} />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end" className="w-52 bg-white border border-slate-200">
                                                                {status !== 'running' && (
                                                                    <DropdownMenuItem
                                                                        className="text-xs cursor-pointer hover:bg-blue-50 text-blue-700 font-bold"
                                                                        onClick={() => handleMarkProjectRunning(proj)}
                                                                    >
                                                                        <PlayCircle size={13} className="mr-2 text-blue-600" /> Mark Running (+ Finances)
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {status === 'running' && (
                                                                    <DropdownMenuItem
                                                                        className="text-xs cursor-pointer hover:bg-emerald-50 text-emerald-700 font-semibold"
                                                                        onClick={async () => {
                                                                            await updateDoc(doc(firestore, 'projects', proj.id), { status: 'finished', updatedAt: serverTimestamp() });
                                                                            toast({ title: 'Project Finished', description: `"${name}" marked as Finished.` });
                                                                        }}
                                                                    >
                                                                        <Check size={13} className="mr-2 text-emerald-600" /> Mark as Finished
                                                                    </DropdownMenuItem>
                                                                )}
                                                                <DropdownMenuItem
                                                                    className="text-xs cursor-pointer hover:bg-slate-50 font-medium"
                                                                    onClick={() => handleDownloadPromax(proj)}
                                                                >
                                                                    <Download size={13} className="mr-2 text-slate-500" /> Promax Order
                                                                </DropdownMenuItem>
                                                                {status === 'pending' && (
                                                                    <DropdownMenuItem
                                                                        className="text-xs cursor-pointer hover:bg-purple-50 text-purple-700 font-semibold"
                                                                        onClick={async () => {
                                                                            await updateDoc(doc(firestore, 'projects', proj.id), { status: 'expected', updatedAt: serverTimestamp() });
                                                                            toast({ title: 'Status Updated', description: `Project "${name}" moved to Expected.` });
                                                                        }}
                                                                    >
                                                                        <Check size={13} className="mr-2 text-purple-600" /> Move to Expected
                                                                    </DropdownMenuItem>
                                                                )}
                                                                <DropdownMenuItem
                                                                    className="text-xs cursor-pointer hover:bg-sky-50 text-sky-700 font-semibold"
                                                                    onClick={() => setIsAiModalOpen(true)}
                                                                >
                                                                    <Sparkles size={13} className="mr-2 text-sky-600" /> Ask SILA AI
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    className="text-xs cursor-pointer text-red-600 hover:bg-red-50 font-medium"
                                                                    onClick={() => setDeletingProject(proj)}
                                                                >
                                                                    <Trash2 size={13} className="mr-2" /> Delete Project
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </CardFooter>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}

                            {(filteredProjects.length > displayLimit || (projects?.length || 0) >= projectFetchLimit) && (
                                <div className="flex flex-col items-center gap-2 pt-4">
                                    <p className="text-xs text-slate-500">
                                        Showing {Math.min(displayLimit, filteredProjects.length)} of {filteredProjects.length} loaded projects
                                    </p>
                                    <div className="flex gap-3">
                                        {filteredProjects.length > displayLimit && (
                                            <Button onClick={() => setDisplayLimit(prev => prev + PAGE_SIZE)} className="bg-primary hover:bg-primary/90 text-white font-bold text-xs h-9 px-5 rounded-xl">
                                                Show More ({filteredProjects.length - displayLimit} loaded)
                                            </Button>
                                        )}
                                        {(projects?.length || 0) >= projectFetchLimit && (
                                            <Button variant="outline" onClick={() => { setProjectFetchLimit(prev => prev + 100); setDisplayLimit(prev => prev + 100); }} className="border-slate-300 text-slate-700 font-semibold text-xs h-9 px-4 rounded-xl">
                                                Load Older Projects (+100)
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </>
                    );
                })()}
            </div>
        </div>
    );

    const renderQuotes = () => (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight font-headline">Quote History</h1>
                    <p className="text-slate-500 text-sm mt-1">All client quote invoices generated from the calculator.</p>
                </div>
                <Button onClick={handleDownloadQuotesCSV} variant="outline" className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs h-9 px-4 rounded-xl gap-2 shadow-2xs">
                    <Download size={13} /> Export CSV
                </Button>
            </div>
            <Card className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                    <Table>
                        <TableHeader className="bg-slate-50 border-b sticky top-0 z-10">
                            <TableRow>
                                <TableHead className="uppercase text-[10px] font-bold tracking-wider text-slate-500">Date</TableHead>
                                <TableHead className="uppercase text-[10px] font-bold tracking-wider text-slate-500">Quote #</TableHead>
                                <TableHead className="uppercase text-[10px] font-bold tracking-wider text-slate-500">Client</TableHead>
                                <TableHead className="uppercase text-[10px] font-bold tracking-wider text-slate-500">Project</TableHead>
                                <TableHead className="uppercase text-[10px] font-bold tracking-wider text-right text-slate-500">Amount (KSh)</TableHead>
                                <TableHead className="uppercase text-[10px] font-bold tracking-wider text-center text-slate-500">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {!invoices || invoices.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center py-16 text-slate-400 italic">No historical quotes found.</TableCell>
                                </TableRow>
                            ) : (
                                invoices.map((inv: any) => (
                                    <TableRow key={inv.id} className="hover:bg-slate-50 transition-colors border-b">
                                        <TableCell className="text-xs text-slate-600">
                                            {inv.createdAt?.seconds ? format(new Date(inv.createdAt.seconds * 1000), 'dd MMM yyyy') : 'N/A'}
                                        </TableCell>
                                        <TableCell className="text-xs font-medium text-slate-500">{inv.invoiceNumber}</TableCell>
                                        <TableCell className="font-bold text-slate-900">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span>{inv.clientName || 'N/A'}</span>
                                                {inv.leadSource === 'google_ads' && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                        Google Ads
                                                    </span>
                                                )}
                                                {inv.leadSource === 'meta_whatsapp_ad' && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                                        Meta Ad → WhatsApp AI
                                                    </span>
                                                )}
                                                {(inv.leadSource === 'whatsapp_ai' || inv.leadSource === 'whatsapp_ai_simulator') && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-teal-100 text-teal-800 border border-teal-200">
                                                        WhatsApp AI
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-xs text-slate-600">{inv.projectName || 'N/A'}</TableCell>
                                        <TableCell className="text-right font-black text-[#095388] tabular-nums">
                                            KSh {inv.grandTotal?.toLocaleString()}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <div className="flex items-center justify-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="text-slate-400 hover:text-primary h-8 w-8 p-0"
                                                    onClick={() => handleDownloadSavedQuote(inv)}
                                                    title="Download PDF"
                                                >
                                                    <Download size={15} />
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 font-bold text-[11px] h-8 px-2"
                                                    onClick={() => { setAdminEditorProject(inv); setIsAdminEditorOpen(true); }}
                                                    title="Edit Bargain & Payment Methods"
                                                >
                                                    Edit / Bargain
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>
            {(invoices?.length || 0) >= quoteFetchLimit && (
                <div className="flex justify-center pt-2">
                    <Button
                        variant="outline"
                        onClick={() => setQuoteFetchLimit((prev) => prev + 100)}
                        className="border-slate-300 text-slate-700 font-semibold text-xs h-9 px-5 rounded-xl"
                    >
                        Load Older Quotes (+100)
                    </Button>
                </div>
            )}
        </div>
    );

    const renderSection = () => {
        switch (activeSection) {
            case 'overview': return renderOverview();
            case 'hot_deals': return <HotDealsPanel />;
            case 'projects': return renderProjects();
            case 'quotes': return renderQuotes();
            case 'finances': return <FinanceManagement isSuperAdmin={isSuperAdmin} activeSubTab={financeSubTab} onSubTabChange={setFinanceSubTab} onOpenAiAssistant={() => setIsAiModalOpen(true)} />;
            case 'investments': return <InvestorManagement />;
            case 'portfolio': return <PortfolioManagement />;
            case 'marketing_ai': return <MarketingAiManagement onOpenWhatsAppAi={() => setActiveSection('whatsapp_ai')} />;
            case 'whatsapp_ai': return <WhatsAppAiInbox onOpenMarketingAi={() => setActiveSection('marketing_ai')} />;
            case 'growth_plan': return <GrowthMarketingPlan />;
            case 'products': return <ProductManagement />;
            case 'partners': return <PartnerManagement />;
            case 'team': return isSuperAdmin ? <StaffManagement /> : null;
            default: return null;
        }
    };

    return (
        <>
            {/* Dedicated Top-Level Printable Sheet (outside main and sidebar) */}
            <div id="printable-layout-sheet" className="hidden print:block bg-white p-6 w-full">
                <div className="border-b border-slate-200 pb-4 mb-6">
                    <div className="flex justify-between items-start mb-6">
                        <div>
                            <h1 className="text-3xl font-black text-slate-950 tracking-tight">SilaPrecast & EcoSlabs</h1>
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">PRESTRESSED BEAMS &amp; CONCRETE BLOCKS</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-slate-900 uppercase tracking-widest">TECHNICAL LAYOUT SHEET</p>
                            <p className="text-sm font-semibold text-slate-600 mt-1">{new Date().toLocaleDateString('en-GB')}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-6 pt-3 border-t border-slate-200 text-left">
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">PROJECT NAME</p>
                            <p className="text-sm font-bold text-slate-900">{selectedProject ? getProjectName(selectedProject) : 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">CLIENT NAME</p>
                            <p className="text-sm font-bold text-slate-900">{selectedProject?.clientName || 'Valued Client'}</p>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">LOCATION</p>
                            <p className="text-sm font-bold text-slate-900">{selectedProject ? getProjectLocation(selectedProject) : 'N/A'}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-5">
                    {selectedProject?.rooms?.map((r: any, idx: number) => {
                        const BEAM_PRICE_PER_METER = selectedProject.settings?.beamType === 'tbeam' ? (pricingRates?.beamTbeamRate || 1200) : (pricingRates?.beamFlatRate || 545);
                        const roomCalcs = calcRoomBlocksAndBeams(r.length, r.width, selectedProject.settings || { beamSpacing: 0.55, blockWidth: 0.2, wastagePercentage: 10 }, BEAM_PRICE_PER_METER, r.name);
                        return <RoomLayoutVisualizer key={idx} calc={roomCalcs} roomName={r.name} />;
                    })}
                </div>
            </div>
            <AdminSidebar
                activeSection={activeSection}
                onSectionChange={(s) => { setActiveSection(s); setDisplayLimit(PAGE_SIZE); }}
                activeFinanceSubTab={financeSubTab}
                onFinanceSubTabSelect={setFinanceSubTab}
                isSuperAdmin={isSuperAdmin}
                adminName={adminName}
                onLogout={handleLogout}
                onManageRates={() => setIsPricingModalOpen(true)}
                onOpenAiAssistant={() => setIsAiModalOpen(true)}
            />

            {/* Main Content Area */}
            <main className="flex-1 h-screen overflow-y-auto bg-slate-50/60 p-4 sm:p-6 lg:p-10 pt-18 lg:pt-10 relative">
                <div className="max-w-6xl mx-auto pb-12">
                    {renderSection()}
                </div>

                {/* Persistent Floating AI Action Button for Admins & Finance */}
                <div className="fixed bottom-6 right-6 z-50">
                    <Button
                        onClick={() => setIsAiModalOpen(true)}
                        className="h-12 sm:h-13 px-4 sm:px-5 rounded-full bg-gradient-to-r from-sky-600 via-indigo-600 to-amber-500 hover:from-sky-700 hover:to-amber-600 text-white font-black text-xs shadow-2xl shadow-sky-600/40 hover:scale-105 active:scale-95 transition-all flex items-center gap-2.5 border-2 border-white/20"
                    >
                        <Sparkles className="w-4 h-4 text-amber-300 animate-spin" style={{ animationDuration: '4s' }} />
                        <span className="tracking-tight text-xs font-black">Ask SILA AI</span>
                        <Badge className="bg-slate-950/60 text-amber-300 border border-amber-400/30 text-[9px] px-1.5 py-0">OPS &amp; FINANCE</Badge>
                    </Button>
                </div>
            </main>

            {/* Delete Confirmation Dialog */}
            <Dialog open={!!deletingProject} onOpenChange={(open) => !open && setDeletingProject(null)}>
                <DialogContent className="w-[92vw] sm:max-w-sm rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-red-600 flex items-center gap-2">
                            <Trash2 size={18} /> Confirm Delete
                        </DialogTitle>
                    </DialogHeader>
                    <p className="text-xs text-slate-600 py-2">
                        Are you sure you want to delete <strong className="text-slate-900">{getProjectName(deletingProject)}</strong>? This action cannot be undone.
                    </p>
                    <DialogFooter className="gap-2 flex-col sm:flex-row">
                        <Button variant="outline" size="sm" onClick={() => setDeletingProject(null)}>Cancel</Button>
                        <Button variant="destructive" size="sm" onClick={handleDeleteProject} disabled={isDeleting}>
                            {isDeleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} Delete Project
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Manage Pricing Rates Dialog */}
            <Dialog open={isPricingModalOpen} onOpenChange={setIsPricingModalOpen}>
                <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <SlidersHorizontal className="text-amber-500" size={20} /> Live Rate &amp; Pricing Management
                        </DialogTitle>
                        <CardDescription className="text-xs text-slate-500">
                            Changes saved here sync in real time across all open invoices and active calculator sessions.
                        </CardDescription>
                    </DialogHeader>
                    <div className="space-y-6 py-3 text-xs">
                        {/* Separate Per-Product Profit Margins (T-Beam vs Flat Beam) */}
                        <div className="space-y-3">
                            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5 border-b pb-1">
                                <TrendingUp size={14} className="text-amber-500" /> Separate Profit Margin (%) per Product — Live Synced to AI
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="bg-gradient-to-r from-sky-50 to-blue-50 border border-sky-200/80 p-3.5 rounded-xl space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="font-bold text-slate-900 text-xs">Prestressed T-Beam Margin</label>
                                        <span className="font-extrabold text-[#095388] bg-sky-100 border border-sky-200 px-2 py-0.5 rounded text-xs">
                                            {tempRates.tbeamProfitMarginPercentage ?? tempRates.profitMarginPercentage ?? 15}%
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="any"
                                            value={tempRates.tbeamProfitMarginPercentage ?? tempRates.profitMarginPercentage ?? 15}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, tbeamProfitMarginPercentage: e.target.value }))}
                                            placeholder="15"
                                            className="w-24 font-bold text-slate-900 bg-white border-sky-300"
                                        />
                                        <span className="text-[11px] font-semibold text-slate-600">% margin on T-Beams</span>
                                    </div>
                                </div>

                                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 p-3.5 rounded-xl space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="font-bold text-slate-900 text-xs">Flat Precast Beam Margin</label>
                                        <span className="font-extrabold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded text-xs">
                                            {tempRates.flatProfitMarginPercentage ?? tempRates.profitMarginPercentage ?? 15}%
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="any"
                                            value={tempRates.flatProfitMarginPercentage ?? tempRates.profitMarginPercentage ?? 15}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, flatProfitMarginPercentage: e.target.value }))}
                                            placeholder="15"
                                            className="w-24 font-bold text-slate-900 bg-white border-amber-300"
                                        />
                                        <span className="text-[11px] font-semibold text-slate-600">% margin on Flat Beams</span>
                                    </div>
                                </div>

                                <div className="bg-gradient-to-r from-cyan-50 to-teal-50 border border-cyan-200/80 p-3.5 rounded-xl space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="font-bold text-slate-900 text-xs">Wall Panels Margin</label>
                                        <span className="font-extrabold text-cyan-800 bg-cyan-100 border border-cyan-200 px-2 py-0.5 rounded text-xs">
                                            {tempRates.wallPanelProfitMarginPercentage ?? 0}%
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="any"
                                            value={tempRates.wallPanelProfitMarginPercentage ?? 0}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, wallPanelProfitMarginPercentage: e.target.value }))}
                                            placeholder="0"
                                            className="w-24 font-bold text-slate-900 bg-white border-cyan-300"
                                        />
                                        <span className="text-[11px] font-semibold text-slate-600">% margin on Wall Panels</span>
                                    </div>
                                </div>
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                                Each product keeps its own independent profit margin. Saving updates the website calculator, official PDF quotes, and WhatsApp AI automatically.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5 border-b pb-1">
                                <Layers size={14} className="text-primary" /> Beam &amp; Infill Block Unit Rates
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                {[
                                    { key: 'beamTbeamRate', label: 'T-Beam Sell Rate (KSh / meter)', placeholder: '1200' },
                                    { key: 'beamFlatRate', label: 'Flat Beam Sell Rate (KSh / meter)', placeholder: '520' },
                                    { key: 'blockTbeamRate', label: 'T-Beam Block Rate (KSh / pcs)', placeholder: '100' },
                                    { key: 'blockFlatRate', label: 'Flat Block Rate (KSh / pcs)', placeholder: '85' },
                                ].map(field => (
                                    <div key={field.key} className="space-y-1.5 bg-slate-50 p-3 rounded-lg border">
                                        <label className="font-semibold text-slate-700 block">{field.label}</label>
                                        <Input
                                            type="number"
                                            value={tempRates[field.key]}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, [field.key]: e.target.value }))}
                                            placeholder={field.placeholder}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5 border-b pb-1">
                                <DollarSign size={14} className="text-emerald-600" /> Promax Factory Supply (Buy) Rates
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                {[
                                    { key: 'promaxTbeamBuyRate', label: 'Promax T-Beam Buy Rate (KSh / meter)', placeholder: '900' },
                                    { key: 'promaxFlatBuyRate', label: 'Promax Flat Beam Buy Rate (KSh / meter)', placeholder: '500' },
                                ].map(field => (
                                    <div key={field.key} className="space-y-1.5 bg-emerald-50/60 p-3 rounded-lg border border-emerald-200">
                                        <label className="font-semibold text-emerald-900 block">{field.label}</label>
                                        <Input
                                            type="number"
                                            value={tempRates[field.key]}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, [field.key]: e.target.value }))}
                                            placeholder={field.placeholder}
                                            className="bg-white"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Precast Wall Panels (4" x 2ft) Live Rates */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between border-b pb-1">
                                <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                                    <Layers size={14} className="text-cyan-600" /> Precast Wall Panels (4&quot; &times; 2ft &middot; 2.7m / 3.0m)
                                </h4>
                                <span className="text-[11px] font-semibold text-cyan-800 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded">
                                    2.7m = KES {Math.round((Number(tempRates.wallPanelRate) || 900) * 2.7).toLocaleString()} &middot; 3.0m = KES {Math.round((Number(tempRates.wallPanelRate) || 900) * 3.0).toLocaleString()}
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                                {[
                                    { key: 'wallPanelRate', label: 'Wall Panel Sell (KSh / m)', placeholder: '900' },
                                    { key: 'hColumnRate', label: 'H-Column Rate (Perimeter, KSh / pc)', placeholder: '3500' },
                                    { key: 'cChannelRate', label: 'C-Channel 2m Rate (House, KSh / pc)', placeholder: '1100' },
                                    { key: 'wallPanelBuyRate', label: 'Wall Panel Buy (KSh / m)', placeholder: '650' },
                                    { key: 'wallPanelWeightKgPerM', label: 'Panel Weight (kg / m)', placeholder: '50' },
                                ].map(field => (
                                    <div key={field.key} className="space-y-1.5 bg-cyan-50/50 p-3 rounded-lg border border-cyan-200/80">
                                        <label className="font-semibold text-slate-800 text-xs block">{field.label}</label>
                                        <Input
                                            type="number"
                                            value={tempRates[field.key] ?? field.placeholder}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, [field.key]: e.target.value }))}
                                            placeholder={field.placeholder}
                                            className="bg-white"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Live Single-Beam Per-m² Simulator reacting to tempRates */}
                        <PerSqmPricingPanel
                            rates={tempRates}
                            compact
                            onApplyRates={(patch) => setTempRates((prev: any) => ({ ...prev, ...patch }))}
                        />

                        <div className="space-y-3">
                            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5 border-b pb-1">
                                <Briefcase size={14} className="text-emerald-600" /> Concrete Materials &amp; Accessories
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                {[
                                    { key: 'cementRate', label: 'Cement Rate (KSh / bag)', placeholder: '800' },
                                    { key: 'sandRate', label: 'Sand Rate (KSh / m³)', placeholder: '3000' },
                                    { key: 'ballastRate', label: 'Ballast Rate (KSh / m³)', placeholder: '3200' },
                                    { key: 'brcRate', label: 'BRC Mesh Rate (KSh / roll)', placeholder: '25000' },
                                ].map(field => (
                                    <div key={field.key} className="space-y-1.5">
                                        <label className="font-semibold text-slate-700 block">{field.label}</label>
                                        <Input
                                            type="number"
                                            value={tempRates[field.key]}
                                            onChange={e => setTempRates((prev: any) => ({ ...prev, [field.key]: e.target.value }))}
                                            placeholder={field.placeholder}
                                        />
                                    </div>
                                ))}
                                <div className="space-y-1.5 col-span-2">
                                    <label className="font-semibold text-slate-700 block">Prop Hire Rate (KSh / prop)</label>
                                    <Input
                                        type="number"
                                        value={tempRates.propRate}
                                        onChange={e => setTempRates((prev: any) => ({ ...prev, propRate: e.target.value }))}
                                        placeholder="500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Google Ads Conversion Tracking Labels */}
                        <div className="space-y-3">
                            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5 border-b pb-1">
                                <Activity size={14} className="text-sky-600" /> Google Ads Conversion Tracking
                            </h4>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                                Paste either the Conversion Label (e.g. <code className="font-mono text-slate-700">AbCdEf123</code>) or full <code className="font-mono text-slate-700">send_to</code> snippet from Google Ads. Updates go live immediately across the public website.
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-sky-50/50 p-3.5 rounded-xl border border-sky-200/70">
                                <div className="space-y-1 sm:col-span-2">
                                    <label className="font-semibold text-slate-700 block">Google Ads Tag ID</label>
                                    <Input
                                        value={tempAdsConfig.awId}
                                        onChange={e => setTempAdsConfig(prev => ({ ...prev, awId: e.target.value }))}
                                        placeholder="AW-18319525008"
                                        className="bg-white font-mono text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-semibold text-slate-700 block">Quote PDF / Order Label</label>
                                    <Input
                                        value={tempAdsConfig.quoteDownloadLabel || ''}
                                        onChange={e => setTempAdsConfig(prev => ({ ...prev, quoteDownloadLabel: e.target.value }))}
                                        placeholder="e.g. AW-18319525008/xxxx"
                                        className="bg-white font-mono text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-semibold text-slate-700 block">Site Inspection Form Label</label>
                                    <Input
                                        value={tempAdsConfig.inspectionRequestLabel || ''}
                                        onChange={e => setTempAdsConfig(prev => ({ ...prev, inspectionRequestLabel: e.target.value }))}
                                        placeholder="e.g. AW-18319525008/xxxx"
                                        className="bg-white font-mono text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-semibold text-slate-700 block">WhatsApp Click Label</label>
                                    <Input
                                        value={tempAdsConfig.whatsappClickLabel || ''}
                                        onChange={e => setTempAdsConfig(prev => ({ ...prev, whatsappClickLabel: e.target.value }))}
                                        placeholder="e.g. AW-18319525008/xxxx"
                                        className="bg-white font-mono text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-semibold text-slate-700 block">Phone Call Click Label</label>
                                    <Input
                                        value={tempAdsConfig.phoneCallLabel || ''}
                                        onChange={e => setTempAdsConfig(prev => ({ ...prev, phoneCallLabel: e.target.value }))}
                                        placeholder="e.g. AW-18319525008/xxxx"
                                        className="bg-white font-mono text-xs"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Resend Branded Email Lead Alerts */}
                        <div className="space-y-3">
                            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5 border-b pb-1">
                                <Sparkles size={14} className="text-emerald-600" /> Branded Email Lead Alerts (sales@silaprecast.co.ke)
                            </h4>
                            <div className="bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-200/70 space-y-2.5">
                                <p className="text-[11px] text-slate-600 leading-relaxed">
                                    Instant HTML lead alerts are sent from <strong className="text-slate-900">sales@silaprecast.co.ke</strong> via Resend whenever a client requests a site inspection, submits a contact inquiry, or downloads a quote. Separate multiple inboxes with commas.
                                </p>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <Input
                                        value={tempSalesAlertEmail}
                                        onChange={e => setTempSalesAlertEmail(e.target.value)}
                                        placeholder="simonmaina4927@gmail.com, sales@silaprecast.co.ke"
                                        className="bg-white text-xs flex-1"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isSendingTestEmail}
                                        onClick={handleSendTestEmail}
                                        className="bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold text-xs shrink-0"
                                    >
                                        {isSendingTestEmail ? 'Sending...' : 'Send Test Email'}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" size="sm" onClick={() => setIsPricingModalOpen(false)}>Cancel</Button>
                        <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold" onClick={handleSaveRates}>
                            <Check size={14} className="mr-1.5" /> Save &amp; Sync Live Rates
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Project Details Dialog */}
            <Dialog open={!!selectedProject} onOpenChange={(open) => !open && setSelectedProject(null)}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto print:hidden">
                    {(() => {
                        if (!selectedProject) return null;
                        const liveSettlement = calculatePromaxSettlement(selectedProject, pricingRates);
                        const calculatedRooms = (liveSettlement.calculatedTotals.perRoomCalculations || []).map((p: any) => ({
                            ...p.room,
                            roomBeamType: p.roomBeamType,
                            roomCalcs: p.roomCalcs,
                        }));
                        return (
                            <>
                                <DialogHeader>
                                    <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                                        <div>
                                            <DialogTitle className="text-2xl font-black text-primary">{getProjectName(selectedProject)}</DialogTitle>
                                            <p className="text-sm text-slate-500">{selectedProject?.clientName || 'No Client'} — {getProjectLocation(selectedProject)}</p>
                                        </div>
                                        {selectedProject.status === 'running' ? (
                                            <Badge className="bg-blue-600 text-white border-0 text-xs font-bold px-3 py-1.5">
                                                Running &middot; Synced to Finances
                                            </Badge>
                                        ) : (
                                            <Button
                                                size="sm"
                                                onClick={() => handleMarkProjectRunning(selectedProject)}
                                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 px-4 rounded-xl gap-1.5"
                                            >
                                                <PlayCircle size={15} /> Mark Running &amp; Upload Finances
                                            </Button>
                                        )}
                                    </div>
                                </DialogHeader>
                                <div className="space-y-6 py-4">
                                    {/* Compact Technical Summary Strip */}
                                    <Card className="bg-slate-50 border border-slate-200/80 shadow-none">
                                        <CardHeader className="pb-2"><CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">Technical Summary</CardTitle></CardHeader>
                                        <CardContent className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                                            <div>
                                                <span className="text-slate-500 block">Total Area</span>
                                                <span className="font-mono font-bold text-slate-900">{liveSettlement.totalArea.toFixed(2)} m²</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 block">Actual Beams</span>
                                                <span className="font-mono font-bold text-slate-900">{(liveSettlement.tbeamActualM + liveSettlement.flatActualM).toFixed(2)} m</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 block">Invoiced Beams</span>
                                                <span className="font-mono font-bold text-slate-900">{(liveSettlement.tbeamInvoicedM + liveSettlement.flatInvoicedM).toFixed(2)} m</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 block">Billed Blocks</span>
                                                <span className="font-mono font-bold text-slate-900">{liveSettlement.totalBlocks.toLocaleString()} pcs</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 block">Est. Tonnage</span>
                                                <span className="font-mono font-bold text-[#095388]">{liveSettlement.totalTonnage.toFixed(2)} t</span>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    {/* Interactive Bargain Rates, Quote Re-Download & Automatic Promax Settlement */}
                                    <PromaxSettlementPanel
                                        project={selectedProject}
                                        pricingRates={pricingRates}
                                        onSaved={(patch) =>
                                            setSelectedProject((prev: any) => (prev ? { ...prev, ...patch } : prev))
                                        }
                                    />

                                    {selectedProject.planData?.imageUri && (
                                        <div className="space-y-2 border border-slate-700 rounded-xl p-4 bg-slate-900 text-white shadow-lg">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-sm font-bold text-sky-400 flex items-center gap-2"><ImageIcon size={16} /> Saved Blueprint CAD Plan</h4>
                                                <span className="text-[10px] bg-sky-500/20 text-sky-300 font-bold px-2 py-0.5 rounded-full border border-sky-500/30">
                                                    {selectedProject.planData.parsedRooms?.length || selectedProject.rooms?.length || 0} Rooms
                                                </span>
                                            </div>
                                            <div className="relative w-full h-[300px] bg-slate-950 rounded-lg overflow-hidden border border-slate-800 flex items-center justify-center">
                                                <img src={selectedProject.planData.imageUri} alt="Blueprint" className="max-w-full max-h-full object-contain" />
                                                {selectedProject.planData.parsedRooms && (
                                                    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1000 1000" preserveAspectRatio="none">
                                                        {selectedProject.planData.parsedRooms.map((r: any, idx: number) => {
                                                            if (!r.boundingBox) return null;
                                                            const [ymin, xmin, ymax, xmax] = r.boundingBox;
                                                            return (
                                                                <g key={idx}>
                                                                    <rect x={xmin} y={ymin} width={xmax - xmin} height={ymax - ymin} fill="rgba(14, 165, 233, 0.18)" stroke="#0ea5e9" strokeWidth={2} rx="6" />
                                                                    <foreignObject x={xmin + 4} y={ymin + 4} width={Math.max(90, xmax - xmin - 8)} height="24">
                                                                        <div className="bg-sky-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded truncate w-fit shadow-sm">
                                                                            {idx + 1}. {r.name}
                                                                        </div>
                                                                    </foreignObject>
                                                                </g>
                                                            );
                                                        })}
                                                    </svg>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Layers size={18} className="text-primary" /> Room Breakdown</h3>
                                        <div className="space-y-2">
                                            {calculatedRooms.map((room: any, i: number) => (
                                                <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                                                    <div>
                                                        <p className="font-bold text-slate-900">{room.name}</p>
                                                        <p className="text-xs text-slate-500">{room.length}m × {room.width}m — {(room.length * room.width).toFixed(2)} m²</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-xs font-bold text-primary">{room.roomCalcs?.invoiceBeamCount} Beams (Invoiced)</p>
                                                        <p className="text-[10px] text-slate-400">{room.roomCalcs?.actualBeamCount} Actual Beams</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                                        <Button className="bg-sky-600 hover:bg-sky-700 text-white font-bold h-11 col-span-2 shadow-md" onClick={() => { router.push(`/project/${selectedProject.id}`); setSelectedProject(null); }}>
                                            <Edit className="mr-2 h-4 w-4" /> Open &amp; Re-Edit in Calculator
                                        </Button>
                                        <Button className="bg-slate-900 hover:bg-slate-800 text-white font-bold h-11" onClick={() => handleDownloadPromax(selectedProject)}>
                                            <Download className="mr-2 h-4 w-4" /> Manufacturing Order
                                        </Button>
                                        <Button variant="outline" className="border-primary text-primary hover:bg-primary/5 font-bold h-11" onClick={() => generateMaterialSchedulePdf({ clientInfo: { projectName: getProjectName(selectedProject), projectLocation: getProjectLocation(selectedProject), clientName: selectedProject.clientName || 'N/A' }, rooms: selectedProject.rooms || [], settings: liveSettlement.effectiveSettings })}>
                                            <Download className="mr-2 h-4 w-4" /> Material Breakdown
                                        </Button>
                                        <Button variant="outline" className="border-primary text-primary hover:bg-primary/5 font-bold h-11" onClick={() => setIsLayoutViewOpen(true)}>
                                            <ImageIcon className="mr-2 h-4 w-4" /> View Layout Diagrams
                                        </Button>
                                        <Button
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11"
                                            onClick={() => {
                                                const settings = liveSettlement.effectiveSettings || selectedProject.settings || { beamSpacing: 0.55, blockWidth: 0.2, wastagePercentage: 10 };
                                                const beamRate = settings?.beamType === 'tbeam' ? (pricingRates?.beamTbeamRate || 1200) : (pricingRates?.beamFlatRate || 520);
                                                const perRoomCalculations = (selectedProject.rooms || []).map((r: any) => ({
                                                    room: r,
                                                    roomCalcs: calcRoomBlocksAndBeams(r.length, r.width, settings, beamRate, r.name),
                                                }));
                                                generateTechnicalLayoutPdf({
                                                    clientInfo: {
                                                        projectName: getProjectName(selectedProject),
                                                        projectLocation: getProjectLocation(selectedProject),
                                                        clientName: selectedProject.clientName || 'N/A',
                                                        beamType: settings?.beamType || 'flat',
                                                    },
                                                    perRoomCalculations,
                                                    action: 'download',
                                                });
                                            }}
                                        >
                                            <Download className="mr-2 h-4 w-4" /> Download Technical Layout (.pdf)
                                        </Button>
                                        <Button variant="outline" className="border-slate-200 text-slate-600 hover:bg-slate-50 font-bold h-11" onClick={() => generateProfitRequestPdf({ clientInfo: { projectName: getProjectName(selectedProject), projectLocation: getProjectLocation(selectedProject), clientName: selectedProject.clientName || 'N/A' }, totals: { beamProfit: liveSettlement.totalNetDue - liveSettlement.blockCommission, blockCommission: liveSettlement.blockCommission, totalProfit: liveSettlement.totalNetDue, totalBeams: liveSettlement.tbeamInvoicedM + liveSettlement.flatInvoicedM, totalBlocks: liveSettlement.totalBlocks } })}>
                                            <FileText className="mr-2 h-4 w-4" /> Profit Request
                                        </Button>
                                    </div>
                                </div>
                            </>
                        );
                    })()}
                </DialogContent>
            </Dialog>



            {/* Layout Diagrams */}
            <Dialog open={isLayoutViewOpen} onOpenChange={setIsLayoutViewOpen}>
                <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col print-dialog-content">
                    <DialogHeader className="print:hidden">
                        <DialogTitle className="text-2xl font-black text-slate-900">Technical Layout Diagrams</DialogTitle>
                        <CardDescription>Visual guide for staff and site technicians.</CardDescription>
                    </DialogHeader>
                    <div className="hidden print:block border-b-2 border-slate-955 pb-4 mb-6">
                        <div className="flex justify-between items-start">
                            <div><h1 className="text-2xl font-black text-slate-950 tracking-tight">SilaPrecast & EcoSlabs</h1><p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Prestressed Beams &amp; Concrete Blocks</p></div>
                            <div className="text-right"><p className="text-xs font-bold text-slate-900">TECHNICAL LAYOUT SHEET</p><p className="text-xs text-slate-500">{new Date().toLocaleDateString('en-GB')}</p></div>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto pr-2 print:overflow-visible print:h-auto">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 py-6 print:grid-cols-1 print:gap-12 print:py-0">
                            {selectedProject?.rooms?.map((r: any, idx: number) => {
                                const BEAM_PRICE_PER_METER = selectedProject.settings?.beamType === 'tbeam' ? (pricingRates?.beamTbeamRate || 1200) : (pricingRates?.beamFlatRate || 545);
                                const roomCalcs = calcRoomBlocksAndBeams(r.length, r.width, selectedProject.settings || { beamSpacing: 0.55, blockWidth: 0.2, wastagePercentage: 10 }, BEAM_PRICE_PER_METER, r.name);
                                return <RoomLayoutVisualizer key={idx} calc={roomCalcs} roomName={r.name} showInternal={true} />;
                            })}
                        </div>
                    </div>
                    <CardFooter className="flex justify-between border-t pt-4 print:hidden">
                        <p className="text-xs text-slate-400 italic">SilaPrecast & EcoSlabs Technical Document (No Financial Figures)</p>
                        <div className="flex gap-2 flex-wrap">
                            <Button
                                variant="outline"
                                className="border-[#095388] text-[#095388] hover:bg-sky-50 font-bold h-11 px-5 rounded-xl gap-2"
                                onClick={() => setIsCadPlanOpen(true)}
                            >
                                <FileText size={16} /> CAD Laying Plan (A3)
                            </Button>
                            <Button
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 px-6 rounded-xl gap-2 shadow-sm"
                                onClick={() => {
                                    if (!selectedProject) return;
                                    const settings = selectedProject.settings || { beamSpacing: 0.55, blockWidth: 0.2, wastagePercentage: 10 };
                                    const beamRate = settings?.beamType === 'tbeam' ? (pricingRates?.beamTbeamRate || 1200) : (pricingRates?.beamFlatRate || 520);
                                    const perRoomCalculations = (selectedProject.rooms || []).map((r: any) => ({
                                        room: r,
                                        roomCalcs: calcRoomBlocksAndBeams(r.length, r.width, settings, beamRate, r.name),
                                    }));
                                    generateTechnicalLayoutPdf({
                                        clientInfo: {
                                            projectName: getProjectName(selectedProject) || 'Site',
                                            projectLocation: getProjectLocation(selectedProject) || 'N/A',
                                            clientName: selectedProject.clientName || 'N/A',
                                            beamType: settings?.beamType || 'flat',
                                        },
                                        perRoomCalculations,
                                        action: 'download',
                                    });
                                }}
                            >
                                <Download size={16} /> Download Technical Layout (.pdf)
                            </Button>
                        </div>
                    </CardFooter>
                </DialogContent>
            </Dialog>

            {/* A3 CAD Beam & Block Laying Plan Editor */}
            {selectedProject && (
                <CadLayingPlanModal
                    open={isCadPlanOpen}
                    onOpenChange={setIsCadPlanOpen}
                    projectName={getProjectName(selectedProject) || 'Site'}
                    clientName={selectedProject.clientName || 'N/A'}
                    location={getProjectLocation(selectedProject) || ''}
                    defaultBeamType={selectedProject.settings?.beamType === 'tbeam' ? 'tbeam' : 'flat'}
                    rooms={selectedProject.rooms || []}
                />
            )}

            {/* Admin Full Project & Quote Editor Modal */}
            <AdminProjectEditorModal
                open={isAdminEditorOpen}
                onOpenChange={setIsAdminEditorOpen}
                project={adminEditorProject}
                staffList={staffList || []}
                pricingRates={pricingRates}
            />

            {/* SILA Operations & Finance AI Assistant Modal */}
            <AdminOperationsAiModal
                isOpen={isAiModalOpen}
                onOpenChange={setIsAiModalOpen}
                projects={projects || []}
                finances={finances || []}
                pricingRates={pricingRates}
            />
        </>
    );
}
