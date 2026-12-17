import { z } from 'zod';

export const DEADLINE_STATUSES = ['todo', 'in_progress', 'done'] as const;
export type DeadlineStatus = (typeof DEADLINE_STATUSES)[number];

export const REMIND_OPTIONS = ['none', 'at_due', '1h', '1d'] as const;
export type RemindOption = (typeof REMIND_OPTIONS)[number];

export const REMIND_OPTION_LABELS: Record<RemindOption, string> = {
  none: 'No reminder',
  at_due: 'At due time',
  '1h': '1 hour before',
  '1d': '1 day before',
};

export interface DeadlineRecord {
  id: string;
  boardId: string;
  ownerId: string;
  title: string;
  note: string;
  dueAt: number; // Epoch ms (UTC instant)
  hasTime: boolean;
  status: DeadlineStatus;
  linkedObjectId: string | null;
  remindOption: RemindOption;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
  pendingSync?: boolean;
}

export const DeadlineTitleSchema = z
  .string()
  .trim()
  .min(1, 'Deadline title is required')
  .max(120, 'Keep title under 120 characters');

export const DeadlineNoteSchema = z
  .string()
  .trim()
  .max(500, 'Keep note under 500 characters');

export const DeadlineCreateSchema = z.object({
  boardId: z.string().min(1).max(128),
  title: DeadlineTitleSchema,
  note: DeadlineNoteSchema.default(''),
  dueAt: z.number().finite(),
  hasTime: z.boolean().default(false),
  status: z.enum(DEADLINE_STATUSES).default('todo'),
  linkedObjectId: z.string().min(1).max(128).nullable().default(null),
  remindOption: z.enum(REMIND_OPTIONS).default('at_due'),
});

export type DeadlineCreateInput = z.infer<typeof DeadlineCreateSchema>;

export const DeadlineUpdateSchema = z.object({
  title: DeadlineTitleSchema.optional(),
  note: DeadlineNoteSchema.optional(),
  dueAt: z.number().finite().optional(),
  hasTime: z.boolean().optional(),
  status: z.enum(DEADLINE_STATUSES).optional(),
  linkedObjectId: z.string().min(1).max(128).nullable().optional(),
  remindOption: z.enum(REMIND_OPTIONS).optional(),
  completedAt: z.number().finite().nullable().optional(),
});

export type DeadlineUpdateInput = z.infer<typeof DeadlineUpdateSchema>;
