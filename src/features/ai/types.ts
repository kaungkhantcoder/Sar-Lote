export interface SourceCitation {
  sourceId: string;
  sourceTitle: string;
  pageNumber: number;
  snippet: string;
}

export interface StudySetSummary {
  id: string;
  kind: 'quiz' | 'flashcards' | 'summary' | 'study_plan';
  title: string;
  sourceIds: string[];
  itemCount: number;
}
