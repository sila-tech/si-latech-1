'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Client-only hook that checks whether the current browser session belongs
 * to an authenticated SI-LATECH staff member (Admin, Field Staff, or Profit portal).
 * Defaults to `false` during SSR to prevent hydration mismatches and guarantee
 * internal margins/profits are never exposed to public customers.
 */
export function useStaffSession(): boolean {
  const [isStaff, setIsStaff] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const hasAdmin = Boolean(sessionStorage.getItem('sila-admin-auth'));
      const hasStaff = Boolean(sessionStorage.getItem('sila-staff-auth'));
      const hasProfit = Boolean(sessionStorage.getItem('sila-auth-token'));
      const isStaffRoute =
        Boolean(pathname?.startsWith('/admin')) ||
        Boolean(pathname?.startsWith('/staff')) ||
        Boolean(pathname?.startsWith('/profit'));
      setIsStaff(hasAdmin || hasStaff || hasProfit || isStaffRoute);
    } catch {
      setIsStaff(false);
    }
  }, [pathname]);

  return isStaff;
}
