import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Tradeline } from "@/utils/tradelineData";
import { supabase } from "@/integrations/supabase/client";
import { getInventory, loadInventoryPages, todayUTC, type VerifiedTradelineRow } from "@/lib/verifiedInventory";

export const deadlineQueryKey = ["verified-tradeline-inventory"];
const columns = "listing_id,slug,bank_name,card_name,card_id,credit_limit,date_opened,price,availability,purchase_deadline,supplier_deadline,reporting_start,reporting_end,verified_at,verified_until,admin_approved" as const;

export function useTradelineInventory(includeInactive = false) {
  const [today, setToday] = useState(todayUTC);
  useEffect(() => {
    const timer = setInterval(() => setToday(todayUTC()), 10000);
    return () => clearInterval(timer);
  }, []);
  const query = useQuery({
    queryKey: [...deadlineQueryKey, includeInactive ? "admin" : "public", today],
    queryFn: async ({ signal }) => {
      return loadInventoryPages<VerifiedTradelineRow>(async after => {
        let page = supabase.from("verified_tradeline_catalog").select(columns)
          .order("listing_id").limit(500).abortSignal(signal);
        if (!includeInactive) page = page.eq("admin_approved", true)
          .gte("purchase_deadline", today).gte("verified_until", today).lte("verified_at", new Date().toISOString()).gt("availability", 0);
        if (after !== undefined) page = page.gt("listing_id", after);
        const { data, error } = await page;
        if (error) throw error;
        if (!data) throw new Error("No inventory response");
        return data;
      });
    },
    retry: 1,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });
  // Fail closed on a failed refresh rather than presenting cached stock as current.
  const result = useMemo<{ inventory: Tradeline[]; allInventory: Tradeline[]; integrityError: Error | null }>(() => {
    if (query.error || !query.data) return { inventory: [], allInventory: [], integrityError: null };
    try { return { ...getInventory(query.data, today), integrityError: null }; }
    catch (cause) { return { inventory: [], allInventory: [], integrityError: cause as Error }; }
  }, [query.data, query.error, today]);
  return { ...query, inventory: result.inventory, allInventory: result.allInventory,
    error: query.error ?? result.integrityError };
}
