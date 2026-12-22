import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTradelineInventory } from "@/hooks/useTradelineInventory";
import { displayDeadline, utcToday } from "@/lib/purchaseDeadlines";
import { isActiveRow } from "@/lib/verifiedInventory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function PurchaseDeadlineManager() {
  const { allInventory, inventory, isPending, error, data, refetch } = useTradelineInventory(true);
  const [view, setView] = useState("inactive");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const today = utcToday();
  const activeIds = new Set(inventory.map(item => item.id));
  const inactive = allInventory.filter(item => !activeIds.has(item.id));
  const rows = new Map(data?.map(row => [row.listing_id, row]));
  const candidates = view === "inactive" ? inactive : inventory;
  const filtered = candidates.filter(item => `${item.id} ${item.cardId} ${item.bankName}`.toLowerCase().includes(search.toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 50));
  const displayPage = Math.min(page, pages);
  const visible = filtered.slice((displayPage - 1) * 50, displayPage * 50);
  const { data: audit, error: auditError } = useQuery({
    queryKey: ["tradeline-deadline-audit"],
    queryFn: async () => {
      const response = await supabase.from("tradeline_deadline_audit").select("*").order("updated_at", { ascending: false }).limit(100);
      if (response.error) throw response.error;
      return response.data;
    },
  });

  return <section className="space-y-5" aria-label="Verified inventory management">
    <h2 className="text-xl font-semibold">Purchase Deadlines &amp; Stock</h2>
    <p className="text-sm text-muted-foreground">Supplier-confirmed cutoffs and verification expiry cannot be extended from this screen. Refresh actual supplier records through the authorized inventory process.</p>
    {isPending ? <Loader2 className="h-6 w-6 animate-spin" /> : error ? <div role="alert"><p className="text-destructive">Could not verify inventory.</p><Button variant="outline" onClick={() => void refetch()}>Retry</Button></div> : <>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="rounded-md border p-3"><p className="text-sm text-muted-foreground">Verified active</p><p className="text-xl font-bold">{inventory.length.toLocaleString()}</p></div>
        <div className="rounded-md border p-3"><p className="text-sm text-muted-foreground">Inactive / archived</p><p className="text-xl font-bold">{inactive.length.toLocaleString()}</p></div>
        <div className="rounded-md border p-3"><p className="text-sm text-muted-foreground">Shortfall to 3,500</p><p className="text-xl font-bold">{Math.max(0, 3500 - inventory.length).toLocaleString()}</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={view} onValueChange={value => { setView(value); setPage(1); }}><TabsList><TabsTrigger value="inactive">Inactive ({inactive.length})</TabsTrigger><TabsTrigger value="active">Active ({inventory.length})</TabsTrigger></TabsList></Tabs>
        <Input className="w-full sm:w-64 min-h-11" aria-label="Search deadlines" placeholder="Bank, listing ID or card ID" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
      </div>
      <p className="text-sm text-muted-foreground">Today: {displayDeadline(today)} (UTC). Inactive listings remain in history and never count toward active stock.</p>
      <div className="border rounded-md overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-card"><tr><th className="p-3 text-left">Listing</th><th className="p-3 text-left">Buy by</th><th className="p-3 text-left">Verified until</th><th className="p-3 text-left">Reporting window</th><th className="p-3 text-left">Stock status</th></tr></thead><tbody>{visible.map(item => {
          const row = rows.get(item.id);
          const status = row && isActiveRow(row, today) ? "Active" : !row?.admin_approved ? "Awaiting approval" : !row.availability ? "Out of stock" : row.verified_until < today ? "Verification expired" : "Deadline expired";
          return <tr key={item.id} className="border-t border-border even:bg-muted/30"><td className="p-3">{item.bankName}<div className="text-muted-foreground">{item.id} · Card {item.cardId}</div></td><td className="p-3 whitespace-nowrap">{item.purchaseDeadline}</td><td className="p-3 whitespace-nowrap">{row ? displayDeadline(row.verified_until) : "—"}</td><td className="p-3 whitespace-nowrap">{item.firstReportingPeriod}</td><td className="p-3">{status}</td></tr>;
        })}{!visible.length && <tr><td colSpan={5} className="p-3 text-muted-foreground">No matching verified listings.</td></tr>}</tbody></table>
      </div>
      <div className="flex items-center gap-3"><Button variant="outline" disabled={displayPage <= 1} onClick={() => setPage(displayPage - 1)}>Previous</Button><span className="text-sm">Page {displayPage} of {pages}</span><Button variant="outline" disabled={displayPage >= pages} onClick={() => setPage(displayPage + 1)}>Next</Button></div>
      <h3 className="font-semibold">Previous deadline audit history</h3>
      {auditError ? <p role="alert">Could not load audit history.</p> : <div className="max-h-80 overflow-auto text-sm">{audit?.length ? audit.map(row => <div key={row.id} className="border-b border-border py-3"><p>{row.listing_id} · {displayDeadline(row.previous_deadline)} → {displayDeadline(row.new_deadline)}</p><p className="text-muted-foreground">{new Date(row.updated_at).toLocaleString()} · Admin {row.administrator}</p></div>) : <p className="text-muted-foreground">No deadline changes recorded.</p>}</div>}
    </>}
  </section>;
}
