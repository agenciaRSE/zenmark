
export type TeamRole = 'owner' | 'admin' | 'editor' | 'viewer';
export type AccountType = 'personal' | 'teams';

export interface User {
  email: string;
  name: string;
  accountType: AccountType;
  companyName?: string;
  role?: TeamRole;
}

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: TeamRole;
  groups: string[]; // IDs de grupos
}

export interface TeamGroup {
  id: string;
  name: string;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  folderId: string;
  createdAt: number;
  tags?: string[];
  favicon?: string;
  createdBy?: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
  isTeamCollection?: boolean;
  allowedGroups?: string[]; // IDs de grupos con acceso
  allowedUsers?: string[];  // Emails de usuarios con acceso
}

export type ViewState = 'landing' | 'auth' | 'dashboard' | 'teams' | 'passwordRecovery';

export type DashboardView = 'vault' | 'members' | 'groups' | 'settings';

export type LegalSection = 'privacy' | 'terms' | 'cookies' | null;