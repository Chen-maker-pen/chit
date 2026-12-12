export const LIMITS = { title: 120, content: 20000 };

export const CATEGORIES = [
  { id: 'handover', label: 'Handover', icon: '⇄', dot: 'bg-sky-400', chip: 'bg-sky-400/10 text-sky-300 ring-sky-400/20', bar: 'from-sky-400' },
  { id: 'incident', label: 'Incident', icon: '⚠', dot: 'bg-rose-400', chip: 'bg-rose-400/10 text-rose-300 ring-rose-400/20', bar: 'from-rose-400' },
  { id: 'stock', label: 'Stock issue', icon: '▦', dot: 'bg-amber-400', chip: 'bg-amber-400/10 text-amber-300 ring-amber-400/20', bar: 'from-amber-400' },
  { id: 'sop', label: 'SOP', icon: '☰', dot: 'bg-emerald-400', chip: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20', bar: 'from-emerald-400' },
  { id: 'general', label: 'General', icon: '✎', dot: 'bg-slate-400', chip: 'bg-slate-400/10 text-slate-300 ring-slate-400/20', bar: 'from-slate-400' },
];
export const categoryById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const PRIORITIES = [
  { id: 'low', label: 'Low', style: 'text-slate-400' },
  { id: 'normal', label: 'Normal', style: 'text-slate-300' },
  { id: 'high', label: 'High', style: 'text-rose-300' },
];

export const SORTS = [
  { id: 'updated', label: 'Last updated' },
  { id: 'created', label: 'Newest' },
  { id: 'priority', label: 'Priority' },
  { id: 'title', label: 'Title A–Z' },
];
