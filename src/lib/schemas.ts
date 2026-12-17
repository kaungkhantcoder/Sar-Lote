import { z } from 'zod';

export const THEME_IDS = ['matcha', 'strawberry', 'blueberry', 'midnight'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const COLOR_MODES = ['light', 'dark'] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

export const STICKY_COLORS = ['mint', 'rose', 'butter', 'sky', 'lavender'] as const;
export type StickyColor = (typeof STICKY_COLORS)[number];

export const STICKER_KINDS = ['coffee', 'notebook', 'plant', 'star', 'cat', 'cassette'] as const;
export type StickerKind = (typeof STICKER_KINDS)[number];

export const DOC_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export const ProfileInputSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  themeId: z.enum(THEME_IDS),
  colorMode: z.enum(COLOR_MODES),
  dailyGoalMinutes: z.union([z.literal(15), z.literal(30)]),
  timezone: z.string().trim().min(1).max(64),
  locale: z.literal('en'),
});

export type ProfileInput = z.infer<typeof ProfileInputSchema>;

export const WorkspaceNameSchema = z.string().trim().min(1, 'Workspace name is required').max(80, 'Keep workspace name under 80 characters');

export const StickyNoteDraftSchema = z.object({
  title: z.string().trim().min(1, 'Add a short title').max(80, 'Title must be 80 characters or fewer'),
  body: z.string().trim().max(400, 'Note body must be 400 characters or fewer'),
  color: z.enum(STICKY_COLORS),
});
