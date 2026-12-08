export interface User {
  email: string;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  folderId: string;
  createdAt: number;
  tags?: string[];
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
}

export type DashboardView = 'vault' | 'settings';

export type LegalSection = 'privacy' | 'terms' | 'cookies' | null;
