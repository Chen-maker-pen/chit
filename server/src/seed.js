import { createNotesRepository } from './notesRepository.js';

/** Realistic demo notes so a reviewer sees the app in use on first load. */
export const SAMPLE_NOTES = [
  {
    title: 'Night shift handover: Zone A picking',
    content:
      'Picked 412 of 430 lines for SO-10293 and SO-10301. Remaining 18 lines are waiting on SKU-PAL-4410 (short by 2 pallets).\n' +
      'Forklift FL-07 battery swapped at 02:40. Bin A-03-2 still blocked by returns, please clear before 08:00 wave.',
    category: 'handover',
    priority: 'high',
    pinned: true,
  },
  {
    title: 'Stock count variance: shrink wrap rolls',
    content:
      'Cycle count shows 37 rolls of SKU-WRAP-500 in B-11-4, system says 45. Checked GRN-5521 and the delivery was 8 short; supplier credit note requested. Adjust after approval.',
    category: 'stock',
    priority: 'normal',
    pinned: false,
  },
  {
    title: 'Near miss at loading bay 3',
    content:
      'Pallet jack rolled off the dock plate while loading DO-88412. Nobody hurt. Dock plate lip is bent, tagged out of service. Maintenance ticket raised, use bay 4 until fixed.',
    category: 'incident',
    priority: 'high',
    pinned: false,
  },
  {
    title: 'SOP: receiving a purchase order',
    content:
      '1. Match the delivery note to the PO (e.g. PO-20417).\n2. Count cartons and check for damage before signing.\n3. Scan each SKU into the receiving bay.\n4. Put away to the suggested bin and confirm the GRN.\n5. Report any shortage in Chit as a Stock issue.',
    category: 'sop',
    priority: 'normal',
    pinned: true,
  },
  {
    title: 'Line 2 changeover notes',
    content:
      'WO-3318 finished at 14:10. Changeover to WO-3320 took 42 min (target 30). Mould heater was slow to reach temperature; recommend pre-heating 20 min before the end of the previous run.',
    category: 'general',
    priority: 'low',
    pinned: false,
  },
];

export async function seedIfEmpty(db) {
  const [{ n }] = await db('notes').count({ n: '*' });
  if (Number(n) > 0) return;
  const repo = createNotesRepository(db);
  // Insert oldest first so the list order looks natural.
  for (const note of [...SAMPLE_NOTES].reverse()) await repo.create(note);
}
