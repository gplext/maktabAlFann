import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";

type Sold = { inLists: number; perArtist: number; picked: number; sold: number };

/** Admin → Artwork Submissions: how many sold works the site shows. */
export function AdminSoldWorks() {
  const { toast } = useToast();
  const [data, setData] = useState<Sold | null>(null);
  const [form, setForm] = useState({ inLists: "", perArtist: "" });
  const [saving, setSaving] = useState(false);
  const fill = (d: Sold) => { setData(d); setForm({ inLists: String(d.inLists), perArtist: String(d.perArtist) }); };
  useEffect(() => {
    fetch("/api/admin/sold-settings", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)).then((d: Sold | null) => { if (d) fill(d); }).catch(() => undefined);
  }, []);
  if (!data) return null;

  const save = async () => {
    setSaving(true);
    const res = await fetch("/api/admin/sold-settings", {
      method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inLists: Number(form.inLists || 0), perArtist: Number(form.perArtist || 0) }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok) { fill(body as Sold); toast({ title: "Saved. The site follows within a minute." }); }
    else toast({ title: "Not saved", description: (body as { error?: string } | null)?.error ?? "Please try again.", variant: "destructive" });
    setSaving(false);
  };
  const changed = form.inLists !== String(data.inLists) || form.perArtist !== String(data.perArtist);
  const field = (key: "inLists" | "perArtist", label: string, help: string, max: number) => (
    <label className="block">
      <span className="text-xs uppercase tracking-widest text-foreground/70">{label}</span>
      <input type="number" min={0} max={max} step={1} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        className="mt-2 block w-28 bg-background border border-border px-3 py-2 text-lg font-display text-primary focus:outline-none focus:border-primary" />
      <span className="mt-2 block text-xs text-foreground/60 leading-relaxed">{help}</span>
    </label>
  );

  return (
    <section className="bg-card border border-border p-6 mb-8">
      <h2 className="font-display text-lg text-primary mb-1">Sold works on the site</h2>
      <p className="text-xs text-foreground/60 mb-5">You have {data.sold.toLocaleString("en-US")} sold works. They are always marked Sold and come after the works for sale.</p>
      <div className="grid md:grid-cols-2 gap-6">
        {field("inLists", "In the main lists", `On Artworks, Paintings by Subject and gallery pages. The ${data.picked} you ticked "show when sold" come first, then the newest. 0 shows none.`, 500)}
        {field("perArtist", "On each artist's page", "The artist's latest sold works, in their own Sold Works row. 0 shows only the ones already in the main lists.", 100)}
      </div>
      <button onClick={save} disabled={saving || !changed}
        className="mt-5 px-6 py-2.5 bg-primary text-primary-foreground text-xs uppercase tracking-widest hover:bg-primary/90 transition-colors disabled:opacity-40">
        {saving ? "Saving…" : "Save"}
      </button>
    </section>
  );
}
