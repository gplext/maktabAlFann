import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Loader2 } from "lucide-react";

type Report = {
  days: number; visitors: number; views: number;
  perDay: { day: string; visitors: number; views: number }[];
  pages: { path: string; name: string | null; visitors: number; views: number }[];
  sources: { name: string; visitors: number }[];
  devices: { name: string; visitors: number }[];
};
const RANGES = [[7, "7 days"], [30, "30 days"], [90, "90 days"], [365, "1 year"]] as const;
const num = (n: number) => n.toLocaleString("en-US");
const nice = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const label = "text-xs uppercase tracking-widest text-foreground/60";

/** Names for the fixed pages; artworks and artists come with their own. */
const PAGES: Record<string, string> = {
  "/": "Home", "/art": "Artworks", "/paintings": "Paintings by Subject", "/artists": "Artists", "/gallery": "Partner Galleries", "/shop": "Shop", "/guides": "Articles",
  "/about": "Our Story", "/delivery-returns": "Delivery & Returns", "/cart": "Cart", "/museum": "3D Museum", "/sitemap": "Sitemap", "/privacy": "Privacy Policy", "/terms": "Terms & Conditions", "/ur": "Urdu home page",
};
const pageName = (p: Report["pages"][number]) => {
  if (p.name) return p.name;
  if (PAGES[p.path]) return PAGES[p.path]!;
  const words = p.path.split("/").filter(Boolean).at(-1)!.replace(/-/g, " ");
  return `${words[0]!.toUpperCase()}${words.slice(1)}${p.path.startsWith("/ur/") ? " (Urdu)" : p.path.startsWith("/guides/") ? " (article)" : ""}`;
};

/** A round number at or above the highest day, for the top line of the chart. */
function top(max: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  const t = [1, 2, 4, 5, 10].map((k) => k * step).find((v) => v >= max)!;
  return Math.max(4, t);
}

function DayChart({ rows }: { rows: Report["perDay"] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = top(Math.max(...rows.map((r) => r.visitors)));
  const every = Math.ceil(rows.length / 6);
  const shown = at == null ? null : rows[at];
  return (
    <div className="relative pl-9 pb-6" onPointerLeave={() => setAt(null)}>
      <div className="relative h-52" role="img" aria-label={`Visitors per day, highest ${num(Math.max(...rows.map((r) => r.visitors)))}. The numbers are in the table below.`}>
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="absolute inset-x-0 border-t border-border" style={{ bottom: `${f * 100}%` }}>
            <span className="absolute -left-9 w-7 text-right -translate-y-1/2 text-[11px] text-foreground/60 tabular-nums">{num(max * f)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end">
          {rows.map((r, i) => (
            <div key={r.day} className="relative flex-1 h-full flex items-end justify-center" onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
              <div className={`w-full max-w-6 rounded-t-[4px] transition-opacity ${at != null && at !== i ? "opacity-50" : ""}`}
                style={{ height: `${(r.visitors / max) * 100}%`, minHeight: r.visitors ? 2 : 0, width: rows.length > 100 ? "100%" : "calc(100% - 2px)", background: "hsl(var(--primary))" }} />
              {i % every === 0 && <span className="absolute top-full mt-2 whitespace-nowrap text-[11px] text-foreground/60">{nice(r.day)}</span>}
            </div>
          ))}
        </div>
        {shown && (
          <div className="absolute -top-2 z-10 pointer-events-none bg-background border border-border px-3 py-2 text-xs whitespace-nowrap shadow-sm"
            style={{ left: `${((at! + 0.5) / rows.length) * 100}%`, transform: `translateX(${at! > rows.length / 2 ? "calc(-100% - 12px)" : "12px"})` }}>
            <p className="font-medium text-foreground">{num(shown.visitors)} {shown.visitors === 1 ? "visitor" : "visitors"}</p>
            <p className="text-foreground/60">{nice(shown.day)} · {num(shown.views)} pages opened</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Shares({ title, rows, total }: { title: string; rows: Report["sources"]; total: number }) {
  return (
    <section className="bg-card border border-border p-6">
      <h2 className="font-display text-lg text-primary mb-4">{title}</h2>
      <table className="w-full text-sm">
        <thead className="sr-only"><tr><th>{title}</th><th>Visitors</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-t border-border first:border-t-0">
              <td className="py-2 text-foreground/80 break-all">{r.name}</td>
              <td className="py-2 pl-3 text-right tabular-nums text-foreground">{num(r.visitors)} <span className="inline-block w-10 text-foreground/60">{Math.round((r.visitors / Math.max(total, 1)) * 100)}%</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Admin → Visitors: how many people open the site, from where, and what they look at. */
export function AdminVisitors() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    fetch(`/api/admin/visits?days=${days}`, { credentials: "include" }).then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d: Report) => { if (live) setData(d); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [days]);

  if (failed) return <p className="py-24 text-center text-foreground/60">Could not load the visitor numbers. Please refresh the page.</p>;
  if (!data) return <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-primary w-10 h-10" /></div>;
  const today = data.perDay.at(-1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Period">
        {RANGES.map(([d, name]) => (
          <button key={d} onClick={() => setDays(d)} aria-pressed={days === d}
            className={`px-4 py-2 text-xs uppercase tracking-widest border transition-colors ${days === d ? "bg-primary text-primary-foreground border-primary" : "border-border text-foreground/70 hover:text-primary hover:border-primary"}`}>{name}</button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 md:gap-6">
        {[["Visitors", data.visitors], ["Pages opened", data.views], ["Visitors today", today?.visitors ?? 0]].map(([name, value]) => (
          <div key={name} className="bg-card border border-border p-4 md:p-6">
            <p className="text-3xl md:text-4xl font-display text-primary mb-1">{num(Number(value))}</p>
            <p className={label}>{name}</p>
          </div>
        ))}
      </div>

      {data.visitors === 0 ? (
        <p className="py-16 text-center border border-border bg-card text-foreground/60">No visitors counted in this period yet.</p>
      ) : (<>
        <section className="bg-card border border-border p-6">
          <h2 className="font-display text-lg text-primary mb-6">Visitors per day</h2>
          <DayChart rows={data.perDay} />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-secondary">Show as a table</summary>
            <div className="mt-3 max-h-72 overflow-y-auto">
              <table className="w-full">
                <thead><tr className={label}><th className="text-left font-normal py-2">Day</th><th className="text-right font-normal">Visitors</th><th className="text-right font-normal">Pages opened</th></tr></thead>
                <tbody>{[...data.perDay].reverse().map((r) => <tr key={r.day} className="border-t border-border"><td className="py-1.5">{nice(r.day)}</td><td className="text-right tabular-nums">{num(r.visitors)}</td><td className="text-right tabular-nums">{num(r.views)}</td></tr>)}</tbody>
              </table>
            </div>
          </details>
        </section>

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <Shares title="Where they came from" rows={data.sources} total={data.sources.reduce((n, s) => n + s.visitors, 0)} />
          <Shares title="Device" rows={data.devices} total={data.visitors} />
        </div>

        <section className="bg-card border border-border p-6">
          <h2 className="font-display text-lg text-primary mb-4">Most visited pages</h2>
          <table className="w-full text-sm">
            <thead><tr className={label}><th className="text-left font-normal py-2">Page</th><th className="text-right font-normal pl-3">Visitors</th><th className="text-right font-normal pl-3">Opened</th></tr></thead>
            <tbody>
              {data.pages.map((p) => (
                <tr key={p.path} className="border-t border-border">
                  <td className="py-2"><Link href={p.path} className="text-foreground/80 hover:text-primary">{pageName(p)}</Link></td>
                  <td className="text-right tabular-nums pl-3">{num(p.visitors)}</td>
                  <td className="text-right tabular-nums pl-3">{num(p.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </>)}
      <p className="text-xs text-foreground/60 leading-relaxed">
        Counted by the site itself, without cookies. A person who comes back on another day counts again. Search robots, the consoles and portals, and anyone signed in to Admin are left out. "Direct" means they typed the address or came from an app that doesn't say, often WhatsApp.
      </p>
    </div>
  );
}
