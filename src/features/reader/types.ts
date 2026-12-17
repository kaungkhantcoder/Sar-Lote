export interface BookSourceSummary {
  id: string;
  title: string;
  pageCount: number;
  currentPage: number;
  status: 'uploading' | 'extracting' | 'ready' | 'error';
}

export interface BookHighlight {
  id: string;
  sourceId: string;
  pageNumber: number;
  excerpt: string;
  color: 'butter' | 'mint' | 'rose' | 'sky';
}
