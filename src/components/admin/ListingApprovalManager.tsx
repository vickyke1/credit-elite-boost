import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTradelineInventory, deadlineQueryKey } from "@/hooks/useTradelineInventory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ListingApprovalManager() {
  const { allInventory, data, isPending, error } = useTradelineInventory(true);
  const client = useQueryClient();
  const [view, setView] = useState("pending");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const approved = useMemo(() => new Set(data?.filter(r => r.admin_approved).map(r => r.listing_id)), [data]);
  const stored = useMemo(() => new Set(data?.map(r => r.listing_id)), [data]);
  const pending = allInventory.filter(i => !approved.has(i.id));
  const live = allInventory.filter(i => approved.has(i.id));
  const list = (view === "pending" ? pending : live).filter(i => `${i.id} ${i.cardId} ${i.bankName}`.toLowerCase().includes(search.toLowerCase()));
  const pages = Math.max(1, Math.ceil(list.length / 50));
  const visible = list.slice((Math.min(page, pages) - 1) * 50, Math.min(page, pages) * 50);

  async function apply(approve: boolean) {
    setBusy(true); setMessage("");
    try {
      const ids = [...selected].filter(id => stored.has(id));
      const { data: count, error: rpcError } = await supabase.rpc("set_tradeline_approval", { p_listing_ids: ids, p_approved: approve });
      if (rpcError) throw rpcError;
      setMessage(`${count} listing${count === 1 ? "" : "s"} ${approve ? "approved (visible only while verified and in stock)" : "removed from the shop"}.`);
      setSelected(new Set());
      await client.invalidateQueries({ queryKey: deadlineQueryKey });
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Update failed."); }
    finally { setBusy(false); }
  }

  const toggle = (id: string) => setSelected(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });

  return <section className="space-y-5" aria-label="Listing approval">
    <h2 className="text-xl font-semibold">Approve Listings for Sale</h2>
    <p className="text-sm text-muted-foreground">Approval is only one requirement: supplier-confirmed stock, valid verification and deadlines are also required.</p>
    {isPending ? <Loader2 className="h-6 w-6 animate-spin" /> : error ? <p role="alert" className="text-destructive">Could not load listings.</p> : <>
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={view} onValueChange={v => { setView(v); setPage(1); setSelected(new Set()); }}><TabsList>
          <TabsTrigger className="min-h-11" value="pending">Awaiting approval ({pending.length})</TabsTrigger>
          <TabsTrigger className="min-h-11" value="approved">Approved ({live.length})</TabsTrigger>
        </TabsList></Tabs>
        <Input className="w-full sm:w-64 min-h-11" aria-label="Search listings" placeholder="Bank, listing ID or card ID" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <Button variant="outline" className="min-h-11" onClick={() => setSelected(new Set(list.map(i => i.id)))}>Select all ({list.length})</Button>
        <Button variant="ghost" className="min-h-11" onClick={() => setSelected(new Set())}>Clear ({selected.size})</Button>
        {view === "pending"
          ? <Button className="min-h-11" disabled={!selected.size || busy} onClick={() => apply(true)}>Approve ({selected.size})</Button>
          : <Button variant="destructive" className="min-h-11" disabled={!selected.size || busy} onClick={() => apply(false)}>Remove from shop ({selected.size})</Button>}
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
      <ul className="divide-y divide-border rounded-md border border-border">
        {visible.map(item => <li key={item.id} className="flex items-center gap-3 p-3">
          <Checkbox className="h-5 w-5" checked={selected.has(item.id)} onCheckedChange={() => toggle(item.id)} disabled={!stored.has(item.id)} aria-label={`Select ${item.bankName} ${item.id}`} />
          <span className="flex-1 min-w-0 truncate">{item.bankName} · {item.id}</span>
          <span className="text-sm text-muted-foreground">${item.price}</span>
          <Badge variant={approved.has(item.id) ? "default" : "secondary"}>{approved.has(item.id) ? "Approved" : "Pending"}</Badge>
        </li>)}
        {!visible.length && <li className="p-3 text-sm text-muted-foreground">No listings here.</li>}
      </ul>
      <div className="flex items-center gap-3">
        <Button variant="outline" className="min-h-11" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
        <span className="text-sm">Page {Math.min(page, pages)} of {pages}</span>
        <Button variant="outline" className="min-h-11" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next</Button>
      </div>
    </>}
  </section>;
}
