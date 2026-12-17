import { z } from 'zod';
import type { ColorMode, StickyColor, ThemeId } from '../../lib/schemas.ts';

export const BACKGROUND_PATTERNS = ['dots', 'grid', 'lines', 'checker', 'paper', 'solid'] as const;
export type BackgroundPattern = (typeof BACKGROUND_PATTERNS)[number];

export const BOARD_FONT_CHOICES = ['sans', 'display', 'mono'] as const;
export type BoardFontChoice = (typeof BOARD_FONT_CHOICES)[number];

export const STICKY_DECORATIONS = ['none', 'tape', 'pin'] as const;
export type StickyDecoration = (typeof STICKY_DECORATIONS)[number];

export const IMAGE_FRAME_STYLES = ['rounded', 'polaroid', 'washi'] as const;
export type ImageFrameStyle = (typeof IMAGE_FRAME_STYLES)[number];

export const SHAPE_KINDS = ['rounded_rect', 'circle', 'heart', 'star', 'cloud'] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];

export const DAILY_GOAL_OPTIONS = [15, 30, 60] as const;
export type DailyGoalMinutes = (typeof DAILY_GOAL_OPTIONS)[number];

export type CanvasTool =
  | 'select'
  | 'hand'
  | 'sticky'
  | 'text'
  | 'checklist'
  | 'shape'
  | 'connector'
  | 'image'
  | 'sticker'
  | 'frame'
  | 'deadline_card';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CanvasObjectBase {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  opacity?: number;
  locked?: boolean;
  groupId?: string;
}

export interface StickyCanvasObject extends CanvasObjectBase {
  type: 'sticky';
  text: string;
  color: StickyColor;
  decoration: StickyDecoration;
  font: BoardFontChoice;
  fontSize: 'sm' | 'md' | 'lg';
}

export interface TextCanvasObject extends CanvasObjectBase {
  type: 'text';
  text: string;
  bold: boolean;
  italic: boolean;
  font: BoardFontChoice;
  fontSize: 'sm' | 'md' | 'lg';
  colorHex: string;
}

export interface ChecklistCanvasObject extends CanvasObjectBase {
  type: 'checklist';
  title: string;
  items: ChecklistItem[];
  color: StickyColor;
  font: BoardFontChoice;
}

export interface ImageCanvasObject extends CanvasObjectBase {
  type: 'image';
  src: string;
  caption: string;
  frameStyle: ImageFrameStyle;
}

export interface StickerCanvasObject extends CanvasObjectBase {
  type: 'sticker';
  stickerId: string;
}

export interface ShapeCanvasObject extends CanvasObjectBase {
  type: 'shape';
  shapeKind: ShapeKind;
  fillHex: string;
  strokeHex: string;
  label: string;
  font: BoardFontChoice;
}

export interface ConnectorCanvasObject extends CanvasObjectBase {
  type: 'connector';
  fromId: string | null;
  toId: string | null;
  fromPoint: { x: number; y: number };
  toPoint: { x: number; y: number };
  strokeHex: string;
  curved: boolean;
}

export interface FrameCanvasObject extends CanvasObjectBase {
  type: 'frame';
  title: string;
  tintHex: string;
}

export interface DeadlineCardCanvasObject extends CanvasObjectBase {
  type: 'deadline_card';
  title: string;
  color: StickyColor;
  decoration: StickyDecoration;
  font: BoardFontChoice;
  maxItems: number;
}

export type CanvasObject =
  | StickyCanvasObject
  | TextCanvasObject
  | ChecklistCanvasObject
  | ImageCanvasObject
  | StickerCanvasObject
  | ShapeCanvasObject
  | ConnectorCanvasObject
  | FrameCanvasObject
  | DeadlineCardCanvasObject;

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasSnapshot {
  camera: CameraState;
  objects: CanvasObject[];
}

export interface BoardRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  title: string;
  coverColor?: string;
  coverEmoji?: string;
  themeId: ThemeId;
  colorMode: ColorMode;
  backgroundPattern: BackgroundPattern;
  backgroundColor: string;
  dailyGoalMinutes: DailyGoalMinutes;
  pendingGoalMinutes?: DailyGoalMinutes;
  artId: string;
  paletteId: string;
  artSeed: number;
  unlockedRegionIds: number[];
  unlockOrder: number[];
  completedAtMs?: number | null;
  motivationText?: string;
  canvasSnapshot: CanvasSnapshot;
  objectCount: number;
  updatedAtMs: number;
  pendingSync?: boolean;
}

export const BoardTitleSchema = z
  .string()
  .trim()
  .min(1, 'Board title cannot be empty')
  .max(80, 'Keep board title under 80 characters');

export const MotivationTextSchema = z
  .string()
  .trim()
  .max(140, 'Keep motivation note under 140 characters');

export const CameraSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  zoom: z.number().finite().min(0.1).max(4),
});
