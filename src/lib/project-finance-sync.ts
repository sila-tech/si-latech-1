import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import { calculatePromaxSettlement, type PromaxSettlementResult } from './promax-settlement';

function fmtKes(n: number): string {
  return n.toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Deterministic finance record ID per project so clicking "Running" or
 * revising negotiated rates NEVER creates duplicate income rows in `finances`.
 */
export function getProjectFinanceDocId(projectId: string): string {
  return `proj-income-${projectId}`;
}

/**
 * Upserts the running project's full Net Profit Due (Option A) into `finances`
 * immediately as an approved `income` entry.
 */
export async function syncRunningProjectToFinances(
  firestore: Firestore,
  project: any,
  pricingRates?: Record<string, number> | null,
  precomputedSettlement?: PromaxSettlementResult
): Promise<{ financeDocId: string; settlement: PromaxSettlementResult }> {
  if (!project?.id) {
    throw new Error('Project ID is required to sync finances.');
  }

  const settlement =
    precomputedSettlement || calculatePromaxSettlement(project, pricingRates);

  const projectName = (project.name || project.projectName || 'Unnamed Project').trim();
  const clientName = (project.clientName || 'Valued Client').trim();
  const netProfit = Number(settlement.totalNetDue.toFixed(2));

  const financeDocId = getProjectFinanceDocId(project.id);
  const finRef = doc(firestore, 'finances', financeDocId);
  const existing = await getDoc(finRef);

  const reason = `Project Profit — ${projectName} (${clientName}) | Sale: KES ${fmtKes(
    settlement.netClientSale
  )} | Promax Paid: KES ${fmtKes(settlement.totalPaidByPromax)} | Bal: KES ${fmtKes(
    settlement.remainingBalanceOwed
  )}`;

  const payload: any = {
    type: 'income',
    amount: netProfit,
    reason,
    requestedBy: 'System',
    status: 'approved',
    projectId: project.id,
    projectName,
    clientName,
    autoSynced: true,
    netClientSale: Number(settlement.netClientSale.toFixed(2)),
    totalGrossDue: Number(settlement.totalGrossDue.toFixed(2)),
    totalVat: Number(settlement.totalVat.toFixed(2)),
    promaxPaid: Number(settlement.totalPaidByPromax.toFixed(2)),
    promaxBalance: Number(settlement.remainingBalanceOwed.toFixed(2)),
    updatedAt: serverTimestamp(),
  };

  if (!existing.exists()) {
    payload.createdAt = serverTimestamp();
  }

  await setDoc(finRef, payload, { merge: true });

  return { financeDocId, settlement };
}

/**
 * Marks a project as `running` and immediately uploads its calculated Net Profit
 * into the live `finances` ledger.
 */
export async function markProjectAsRunning(
  firestore: Firestore,
  project: any,
  pricingRates?: Record<string, number> | null
): Promise<{ financeDocId: string; settlement: PromaxSettlementResult }> {
  const settlement = calculatePromaxSettlement(project, pricingRates);

  await updateDoc(doc(firestore, 'projects', project.id), {
    status: 'running',
    profit: Number(settlement.totalNetDue.toFixed(2)),
    updatedAt: serverTimestamp(),
  });

  return syncRunningProjectToFinances(
    firestore,
    { ...project, status: 'running' },
    pricingRates,
    settlement
  );
}
