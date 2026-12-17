export interface ActivityDaySummary {
  localDate: string; // YYYY-MM-DD in user timezone
  activeSeconds: number;
  goalMinutes: 15 | 30;
  goalMet: boolean;
  freezeUsed: boolean;
}

export interface MonthlyArtworkSummary {
  yearMonth: string; // YYYY-MM
  themeSeed: string;
  totalRegions: number;
  unlockedRegionIds: number[];
  paletteId: string;
  completed: boolean;
}
