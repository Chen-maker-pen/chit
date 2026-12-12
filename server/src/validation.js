import { z } from 'zod';

export const CATEGORIES = ['general', 'handover', 'incident', 'stock', 'sop'];
export const PRIORITIES = ['low', 'normal', 'high'];
export const LIMITS = { title: 120, content: 20000 };

const title = z
  .string({ error: 'Title is required' })
  .trim()
  .min(1, 'Title is required')
  .max(LIMITS.title, `Title must be at most ${LIMITS.title} characters`);

const content = z
  .string({ error: 'Content is required' })
  .trim()
  .min(1, 'Content is required')
  .max(LIMITS.content, `Content must be at most ${LIMITS.content} characters`);

const category = z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` });
const priority = z.enum(PRIORITIES, { error: `Priority must be one of: ${PRIORITIES.join(', ')}` });
const pinned = z.boolean({ error: 'Pinned must be true or false' });

/** POST and PUT: a full note. Optional fields fall back to defaults. */
export const noteInput = z.strictObject({
  title,
  content,
  category: category.default('general'),
  priority: priority.default('normal'),
  pinned: pinned.default(false),
});

/** PATCH: any subset, but at least one field. */
export const notePatch = z
  .strictObject({
    title: title.optional(),
    content: content.optional(),
    category: category.optional(),
    priority: priority.optional(),
    pinned: pinned.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const listQuery = z.object({
  q: z.string().trim().max(200).optional(),
  category: category.optional(),
  priority: priority.optional(),
  pinned: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  sort: z.enum(['updated', 'created', 'title', 'priority']).default('updated'),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  offset: z.coerce.number().int().min(0).default(0),
});

export const idParam = z.coerce
  .number({ error: 'Note id must be a positive integer' })
  .int('Note id must be a positive integer')
  .positive('Note id must be a positive integer');
