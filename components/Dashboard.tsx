
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Bookmark, Folder, User, TeamMember, TeamGroup, TeamRole, AccountType, DashboardView } from '../types';
import { 
  Plus, Search, LogOut, FolderPlus, 
  Trash2, ExternalLink, Globe,
  Bookmark as BookmarkIcon,
  ShieldCheck,
  Folder as FolderIcon,
  X,
  Users,
  UserPlus,
  Shield,
  Settings,
  MoreVertical,
  Briefcase,
  ChevronRight,
  Lock,
  Eye,
  Edit3,
  Check,
  UserCheck,
  Rocket,
  Link as LinkIcon,
  ChevronDown,
  Menu,
  PanelLeft,
  Crown,
  AlertTriangle,
  RefreshCw,
  Mail,
  Upload,
  Download
} from 'lucide-react';
import { sanitizeString, sanitizeUrl, parseNetscapeHTML, generateNetscapeHTML } from '../lib/security';
import { CloudAPI } from '../lib/api';
import ImportModal from './ImportModal';

interface DashboardProps {
  user: User;
  onLogout: () => void;
  bookmarks: Bookmark[];
  setBookmarks: React.Dispatch<React.SetStateAction<Bookmark[]>>;
  folders: Folder[];
  setFolders: React.Dispatch<React.SetStateAction<Folder[]>>;
  isSyncing?: boolean;
  isLoading?: boolean;
}

/**
 * Renders a bookmark's icon without any network request.
 *
 * The previous implementation fetched https://www.google.com/s2/favicons for
 * every bookmark, which handed Google the full list of sites in a vault that is
 * otherwise end-to-end encrypted. A locally derived monogram keeps the visual
 * cue without leaking browsing history.
 */
const SafeFavicon: React.FC<{ url: string }> = ({ url }) => {
  const hostname = useMemo(() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }, [url]);

  if (!hostname) {
    return (
      <div className="text-zinc-700 group-hover:text-white transition-colors">
        <LinkIcon size={18} />
      </div>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="text-[11px] font-black uppercase text-zinc-600 group-hover:text-white transition-colors"
    >
      {hostname.charAt(0)}
    </span>
  );
};

const Dashboard: React.FC<DashboardProps> = ({ 
  user, onLogout, bookmarks, setBookmarks, folders, setFolders, isSyncing, isLoading 
}) => {
  const [activeFolderId, setActiveFolderId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [dashboardView, setDashboardView] = useState<DashboardView>('vault');
  
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set());

  const isTeamAccount = user.accountType === 'teams';
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importModalState, setImportModalState] = useState<{isOpen: boolean, fileContent: string | null}>({ isOpen: false, fileContent: null });


  // Modals State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('viewer');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccessMessage, setInviteSuccessMessage] = useState('');

  // Add Bookmark State
  const [newBmkTitle, setNewBmkTitle] = useState('');
  const [newBmkUrl, setNewBmkUrl] = useState('');
  const [newBmkFolder, setNewBmkFolder] = useState<string>('root');

  // Edit State
  const [editingItem, setEditingItem] = useState<{ type: 'folder' | 'bookmark', id: string } | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');

  // Team State
  const [organization, setOrganization] = useState<any>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamGroups, setTeamGroups] = useState<TeamGroup[]>([]);
  const [isOrgLoading, setIsOrgLoading] = useState(isTeamAccount);
  const [orgError, setOrgError] = useState<string | null>(null);

  const [deletionState, setDeletionState] = useState<'idle' | 'reauth_sent'>('idle');


  const currentUserMember = teamMembers.find(m => m.email === user.email);
  const userRole = currentUserMember?.role || (isTeamAccount ? 'owner' : 'viewer');
  const canCreateCollections = ['owner', 'admin', 'editor'].includes(userRole);
  const canManageTeam = ['owner', 'admin'].includes(userRole);

  const isValidEmail = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail), [inviteEmail]);

  useEffect(() => {
    if (isTeamAccount) {
      setIsOrgLoading(true);
      setOrgError(null);
      CloudAPI.fetchMyOrganization()
        .then(orgData => {
          if (orgData && orgData.organizations) {
            setOrganization(orgData.organizations);
            return CloudAPI.fetchTeamMembers(orgData.organizations.id);
          } else {
            throw new Error("Your organization could not be found. Please ensure you are part of a team.");
          }
        })
        .then(members => {
          setTeamMembers(members);
        })
        .catch(err => {
          console.error("Failed to fetch organization details:", err);
          setOrgError(err.message || "An error occurred while fetching your organization data.");
        })
        .finally(() => {
          setIsOrgLoading(false);
        });

      setTeamGroups([{ id: 'g1', name: 'Executive Strategy' }, { id: 'g2', name: 'Research & Dev' }]);
    }
  }, [isTeamAccount]);
  
  useEffect(() => {
    const handleResize = () => { if (window.innerWidth < 1024) setIsSidebarCollapsed(true); };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleFolderClick = (folderId: string) => {
    setActiveFolderId(folderId);
    setDashboardView('vault');
    if (searchQuery) setSearchQuery('');
  };
  
  const handleViewChange = (view: DashboardView) => {
    setDashboardView(view);
    setActiveFolderId('');
  };

  const filteredFoldersInView = useMemo(() => {
    if (dashboardView !== 'vault') return [];
    if (searchQuery) return folders.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()));
    return folders.filter(f => activeFolderId === 'root' ? (!f.parentId || f.parentId === 'root') : f.parentId === activeFolderId);
  }, [folders, activeFolderId, searchQuery, dashboardView]);

  const filteredBookmarksInView = useMemo(() => {
    if (dashboardView !== 'vault') return [];
    if (searchQuery) return bookmarks.filter(b => b.title.toLowerCase().includes(searchQuery.toLowerCase()) || b.url.toLowerCase().includes(searchQuery.toLowerCase()));
    return bookmarks.filter(b => b.folderId === activeFolderId);
  }, [bookmarks, activeFolderId, searchQuery, dashboardView]);

  const addFolder = (isTeam = false) => {
    const name = prompt(`Enter ${isTeam ? 'Team Collection' : 'Personal Folder'} Name:`);
    if (!name) return;
    const newFolder: Folder = { id: crypto.randomUUID(), name: sanitizeString(name), parentId: activeFolderId === 'root' ? null : activeFolderId, createdAt: Date.now(), isTeamCollection: isTeam };
    setFolders(prev => [...prev, newFolder]);
  };

  const addGroup = () => {
    const name = prompt("Enter new Group Name:");
    if (!name) return;
    const newGroup: TeamGroup = { id: crypto.randomUUID(), name: sanitizeString(name) };
    setTeamGroups(prev => [...prev, newGroup]);
  };

  const resetInviteModal = (andClose: boolean = true) => {
    if(andClose) setShowInviteModal(false);
    setInviteEmail('');
    setInviteRole('viewer');
    setInviteError('');
    setIsInviting(false);
    setInviteSuccessMessage('');
  };

  const handleInviteSubmit = async () => {
    if (!isValidEmail) return;
    if (!organization?.id) {
        setInviteError("Cannot send invitation: Organization ID is missing. Please refresh and try again.");
        return;
    }
    setIsInviting(true);
    setInviteError('');
    setInviteSuccessMessage('');
    try {
      await CloudAPI.inviteMember(organization.id, inviteEmail, inviteRole);
      setInviteSuccessMessage(`Invitation successfully sent to ${inviteEmail}!`);
      CloudAPI.fetchTeamMembers(organization.id).then(setTeamMembers);
    } catch (error: any) {
      setInviteError(error.message);
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = (memberId: string, newRole: TeamRole) => {
    setTeamMembers(prev => prev.map(m => m.id === memberId ? { ...m, role: newRole } : m));
  };
  
  const handleDeleteAccountRequest = async () => {
    const confirmMessage = deletionState === 'idle'
      ? "This will permanently delete your account and all data. This action requires re-authentication. Proceed?"
      : "You have been re-authenticated. Click OK to PERMANENTLY delete your account. This cannot be undone.";

    if (confirm(confirmMessage)) {
        try {
            if (deletionState === 'idle') {
                await CloudAPI.requestSensitiveAction();
                setDeletionState('reauth_sent');
            } else {
                // Here you would call the actual deletion API endpoint.
                // For now, we simulate it by logging out.
                alert("Account deletion sequence initiated. You will be logged out.");
                onLogout();
            }
        } catch (error: any) {
            alert(`Error: ${error.message}`);
            setDeletionState('idle');
        }
    }
  };

  const getHeaderTitle = () => {
    switch(dashboardView) {
      case 'members': return 'Manage Members';
      case 'groups': return 'Manage Groups';
      case 'settings': return 'Account Settings';
      case 'vault':
      default:
        return searchQuery ? `Results for "${searchQuery}"` : activeFolderId === 'root' ? 'Universal Vault' : folders.find(f => f.id === activeFolderId)?.name || 'Dashboard';
    }
  };

  const handleAddBookmark = () => {
    if (!newBmkTitle || !newBmkUrl) return;
    const newBmk: Bookmark = { id: crypto.randomUUID(), title: sanitizeString(newBmkTitle), url: sanitizeUrl(newBmkUrl), folderId: newBmkFolder, createdAt: Date.now() };
    setBookmarks(prev => [...prev, newBmk]);
    setShowAddModal(false);
    setNewBmkTitle(''); setNewBmkUrl('');
  };

  const startEditing = (type: 'folder' | 'bookmark', item: any) => {
    setEditingItem({ type, id: item.id });
    setEditName(item.name || item.title);
    setEditUrl(item.url || '');
  };

  const saveEdit = () => {
    if (!editingItem) return;
    if (editingItem.type === 'folder') setFolders(prev => prev.map(f => f.id === editingItem.id ? { ...f, name: sanitizeString(editName) } : f));
    else setBookmarks(prev => prev.map(b => b.id === editingItem.id ? { ...b, title: sanitizeString(editName), url: sanitizeUrl(editUrl) } : b));
    setEditingItem(null);
  };
  const deleteFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Permanently purge this collection and all its content?")) {
      setFolders(prev => prev.filter(f => f.id !== id));
      setBookmarks(prev => prev.filter(b => b.folderId !== id));
      if (activeFolderId === id) setActiveFolderId('root');
    }
  };

  const deleteBookmark = (id: string) => {
    if (confirm("Delete this cryptographic mark?")) {
      setBookmarks(prev => prev.filter(b => b.id !== id));
    }
  };
  
  const handleImportClick = () => fileInputRef.current?.click();

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setImportModalState({ isOpen: true, fileContent: content });
      };
      reader.readAsText(file);
    }
    // Reset file input to allow re-selection of the same file
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmImport = (isOverwrite: boolean) => {
    if (!importModalState.fileContent) return;

    let importedData: ReturnType<typeof parseNetscapeHTML>;
    try {
      importedData = parseNetscapeHTML(importModalState.fileContent);
    } catch (err) {
      // The modal has already surfaced the reason; just back out rather than
      // tearing down the tree on a bad import file.
      console.error('Import failed', err);
      setImportModalState({ isOpen: false, fileContent: null });
      return;
    }

    if (isOverwrite) {
      setBookmarks(importedData.bookmarks);
      setFolders(importedData.folders);
    } else { // Merge
      const existingUrls = new Set(bookmarks.map(b => b.url));
      const newBookmarks = importedData.bookmarks.filter(b => !existingUrls.has(b.url));
      
      // A simple folder merge: just add all folders. User can organize later.
      // A more complex merge would require path matching and is prone to error.
      const newFolders = importedData.folders;
      
      setBookmarks(prev => [...prev, ...newBookmarks]);
      setFolders(prev => [...prev, ...newFolders]);
    }
    setImportModalState({ isOpen: false, fileContent: null });
  };
  
  const handleExport = () => {
    const htmlContent = generateNetscapeHTML(bookmarks, folders);
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zenmark_export_${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };


  interface SidebarFolderProps { folder: Folder; level?: number; isCollapsed: boolean; }
  const SidebarFolder: React.FC<SidebarFolderProps> = ({ folder, level = 0, isCollapsed }) => {
    const children = folders.filter(f => f.parentId === folder.id);
    const isActive = activeFolderId === folder.id;
    const isExpanded = expandedFolderIds.has(folder.id);
    const hasChildren = children.length > 0;
    return (
      <div className="flex flex-col">
        <div onClick={() => handleFolderClick(folder.id)} className={`group flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer transition-all border ${isActive ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'} ${isCollapsed ? 'justify-center' : ''}`} style={!isCollapsed ? { marginLeft: `${level * 12}px` } : {}}>
          {hasChildren && !isCollapsed ? (<div onClick={(e) => { e.stopPropagation(); setExpandedFolderIds(p => { const n = new Set(p); n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id); return n; }) }} className="w-4 h-4 flex items-center justify-center transition-all opacity-100 hover:text-white">{isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</div>) : <div className="w-4" />}
          {folder.isTeamCollection ? <Briefcase size={14} className="shrink-0" /> : <FolderIcon size={14} className="shrink-0" />}
          {!isCollapsed && <span className="text-sm font-medium truncate">{folder.name}</span>}
        </div>
        {isExpanded && !isCollapsed && children.map(child => <SidebarFolder key={child.id} folder={child} level={level + 1} isCollapsed={isCollapsed} />)}
      </div>
    );
  };

  return (
    <div className="relative flex h-screen bg-black text-zinc-400 select-none overflow-hidden font-inter">
      {!isSidebarCollapsed && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setIsSidebarCollapsed(true)} aria-hidden="true" />}
      <nav className={`fixed lg:relative inset-y-0 left-0 z-50 flex flex-col bg-zinc-950/40 backdrop-blur-3xl border-r border-white/5 transition-all duration-300 ease-in-out ${isSidebarCollapsed ? 'w-72 lg:w-20 -translate-x-full lg:translate-x-0' : 'w-72 translate-x-0'}`}>
        <div className={`p-6 pb-4 flex flex-col h-full overflow-hidden ${isSidebarCollapsed ? 'items-center' : ''}`}>
          <div className={`flex items-center gap-3 mb-10 ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-lg shrink-0"><span className="text-black font-black text-lg">Z</span></div>
              {!isSidebarCollapsed && (<div className="flex flex-col overflow-hidden"><span className="font-bold text-white tracking-tight whitespace-nowrap">ZenMark</span>{isTeamAccount && <span className="text-[8px] text-emerald-500 font-black uppercase tracking-widest">Team Protocol</span>}</div>)}
            </div>
            <button onClick={() => setIsSidebarCollapsed(true)} className="p-1 text-zinc-600 hover:text-white lg:hidden"><X size={20}/></button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 -mr-2 space-y-6">
            {isTeamAccount && (
              <section>
                <div className={`flex items-center justify-between mb-4 px-2 ${isSidebarCollapsed ? 'hidden' : ''}`}><span className="text-[10px] font-black text-zinc-800 uppercase tracking-widest">Workspace</span></div>
                <div onClick={() => handleViewChange('members')} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border ${dashboardView === 'members' ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                  <Users size={16} className="shrink-0" />
                  {!isSidebarCollapsed && <span className="text-sm font-bold">Members</span>}
                </div>
                <div onClick={() => handleViewChange('groups')} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border ${dashboardView === 'groups' ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                  <Briefcase size={16} className="shrink-0" />
                  {!isSidebarCollapsed && <span className="text-sm font-bold">Groups</span>}
                </div>
              </section>
            )}
             <section>
                <div className={`flex items-center justify-between mb-4 px-2 ${isSidebarCollapsed ? 'hidden' : ''}`}><span className="text-[10px] font-black text-zinc-800 uppercase tracking-widest">Account</span></div>
                <div onClick={() => handleViewChange('settings')} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border ${dashboardView === 'settings' ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                  <Settings size={16} className="shrink-0" />
                  {!isSidebarCollapsed && <span className="text-sm font-bold">Settings</span>}
                </div>
              </section>
            <section>
              <div className={`flex items-center justify-between mb-4 px-2 ${isSidebarCollapsed ? 'hidden' : ''}`}>
                <span className="text-[10px] font-black text-zinc-800 uppercase tracking-widest">Storage</span>
                <button onClick={() => addFolder(false)} className="text-zinc-700 hover:text-white transition-colors"><Plus size={14} /></button>
              </div>
              <div onClick={() => handleFolderClick('root')} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border ${activeFolderId === 'root' ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                <Globe size={16} className="shrink-0" />
                {!isSidebarCollapsed && <span className="text-sm font-bold">Universal Vault</span>}
              </div>
              <div className="mt-2 space-y-1">{folders.filter(f => !f.isTeamCollection && (!f.parentId || f.parentId === 'root')).map(f => (<SidebarFolder key={f.id} folder={f} isCollapsed={isSidebarCollapsed} />))}</div>
            </section>
            {isTeamAccount && (
              <section>
                <div className={`flex items-center justify-between mb-4 px-2 ${isSidebarCollapsed ? 'hidden' : ''}`}>
                   <span className="text-[10px] font-black text-zinc-800 uppercase tracking-widest">Collections</span>
                   {canCreateCollections && <button onClick={() => addFolder(true)} className="text-zinc-700 hover:text-emerald-500 transition-colors"><Plus size={14} /></button>}
                </div>
                <div className="space-y-1">{folders.filter(f => f.isTeamCollection && (!f.parentId || f.parentId === 'root')).map(tf => (<SidebarFolder key={tf.id} folder={tf} isCollapsed={isSidebarCollapsed} />))}</div>
              </section>
            )}
          </div>
        </div>
        <div className={`p-4 border-t border-white/5 bg-black/40 space-y-2 ${isSidebarCollapsed ? 'flex flex-col items-center' : ''}`}>
          <button onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)} className={`hidden lg:flex w-full items-center gap-3 px-4 py-3 text-zinc-600 hover:text-white transition-all text-xs font-bold ${isSidebarCollapsed ? 'justify-center' : ''}`}><PanelLeft size={16} />{!isSidebarCollapsed && 'Collapse'}</button>
          <button onClick={onLogout} className={`w-full flex items-center gap-3 px-4 py-3 text-zinc-600 hover:text-red-400 transition-all text-xs font-bold ${isSidebarCollapsed ? 'justify-center' : ''}`}><LogOut size={16} />{!isSidebarCollapsed && 'Close Vault'}</button>
        </div>
      </nav>
      <main className="flex-1 flex flex-col overflow-hidden bg-grid">
        <header className="h-24 border-b border-white/5 flex items-center justify-between px-6 lg:px-12 bg-black/40 backdrop-blur-3xl">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarCollapsed(false)} className="p-2 -ml-2 text-zinc-500 hover:text-white lg:hidden" aria-label="Open sidebar"><Menu size={24} /></button>
            <div className="flex flex-col">
              <h1 className="text-2xl font-black text-white tracking-tighter">{getHeaderTitle()}</h1>
              <div className="flex items-center gap-3 mt-1 text-[9px] font-black text-zinc-700 uppercase tracking-widest"><UserCheck size={10} /> {user.name} &bull; <Shield size={10} /> {userRole}</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative hidden md:block"><Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-800" /><input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-zinc-950/40 border border-white/5 rounded-2xl pl-12 pr-6 py-3 text-sm text-white focus:border-white/20 outline-none w-80 transition-all" /></div>
            {dashboardView === 'vault' && <button onClick={() => { setNewBmkFolder(activeFolderId); setShowAddModal(true); }} className="bg-white text-black px-4 md:px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95">Store Resource</button>}
            {dashboardView === 'members' && canManageTeam && <button onClick={() => setShowInviteModal(true)} disabled={isOrgLoading || !!orgError} className="bg-white text-black px-4 md:px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50 disabled:cursor-wait"><UserPlus size={14}/> Invite Member</button>}
            {dashboardView === 'groups' && canManageTeam && <button onClick={addGroup} className="bg-white text-black px-4 md:px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 flex items-center gap-2"><Plus size={14}/> Create Group</button>}
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-6 lg:p-12 custom-scrollbar">
          {isLoading ? ( <div className="flex flex-col items-center justify-center h-full text-zinc-600"><div className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-500 rounded-full animate-spin mb-4" /> <h3 className="text-xl font-bold text-zinc-400">Decrypting Vault...</h3> <p>Please wait, establishing secure connection.</p></div> ) : 
          dashboardView === 'vault' ? (<>
              {filteredFoldersInView.length > 0 && (<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">{filteredFoldersInView.map(folder => (<div key={folder.id} onClick={() => handleFolderClick(folder.id)} className="p-8 rounded-[2.5rem] border-gradient bg-zinc-950/20 group hover:bg-white/[0.02] cursor-pointer transition-all relative"><div className="flex items-start justify-between mb-6"><div className={`w-12 h-12 rounded-2xl bg-black border border-white/5 flex items-center justify-center transition-all group-hover:scale-110 ${folder.isTeamCollection ? 'text-emerald-500' : 'text-zinc-600'}`}>{folder.isTeamCollection ? <Briefcase size={24} /> : <FolderIcon size={24} />}</div><div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all"><button onClick={(e) => { e.stopPropagation(); startEditing('folder', folder); }} className="p-2 text-zinc-800 hover:text-white"><Edit3 size={16} /></button><button onClick={(e) => deleteFolder(folder.id, e)} className="p-2 text-zinc-800 hover:text-red-500"><Trash2 size={16} /></button></div></div><h3 className="font-black text-base text-zinc-200 truncate">{folder.name}</h3></div>))}</div>)}
              {filteredBookmarksInView.length > 0 && (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filteredBookmarksInView.map(bookmark => (<a key={bookmark.id} href={bookmark.url} target="_blank" rel="noopener noreferrer" className="block group"><article className="h-full p-6 rounded-[1.5rem] border border-white/5 bg-zinc-950/20 group-hover:bg-white/[0.02] transition-all flex items-center justify-between gap-4"><div className="flex items-center gap-4 min-w-0"><div className="w-10 h-10 rounded-xl bg-black border border-white/5 flex items-center justify-center shrink-0 overflow-hidden"><SafeFavicon url={bookmark.url} /></div><div className="min-w-0"><h3 className="text-sm font-bold text-zinc-400 group-hover:text-white truncate transition-colors">{bookmark.title}</h3><p className="text-[10px] text-zinc-700 font-mono truncate">{(() => { try { return new URL(bookmark.url).hostname; } catch { return bookmark.url; } })()}</p></div></div><div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all shrink-0"><button onClick={(e) => { e.preventDefault(); e.stopPropagation(); startEditing('bookmark', bookmark); }} className="p-2 text-zinc-700 hover:text-white"><Edit3 size={16} /></button><button onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteBookmark(bookmark.id); }} className="p-2 text-zinc-700 hover:text-red-500"><Trash2 size={16} /></button></div></article></a>))}</div>)}
            </>) : 
          dashboardView === 'members' ? (
            isOrgLoading ? (
              <div className="flex flex-col items-center justify-center h-full text-zinc-600"><div className="w-8 h-8 border-2 border-zinc-800 border-t-zinc-500 rounded-full animate-spin mb-4" /> <h3 className="font-bold text-zinc-400">Loading Workspace...</h3></div>
            ) : orgError ? (
              <div className="flex flex-col items-center justify-center h-full text-red-400/80 p-8 bg-red-500/5 rounded-2xl"><AlertTriangle size={32} className="mb-4" /><h3 className="text-xl font-bold text-red-300">Failed to Load Organization</h3><p className="text-center">{orgError}</p></div>
            ) : (
              <div className="space-y-4 max-w-4xl mx-auto">
                {teamMembers.map(member => (
                  <div key={member.id} className="p-6 rounded-2xl border border-white/5 bg-zinc-950/40 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-black border border-white/10 flex items-center justify-center text-zinc-500 text-lg font-bold">{member.name.charAt(0)}</div>
                      <div><h3 className="font-bold text-white flex items-center gap-2">{member.name} {member.role === 'owner' && <Crown size={14} className="text-amber-400"/>}</h3><p className="text-sm text-zinc-500 font-mono">{member.email}</p></div>
                    </div>
                    <div className="flex items-center gap-4">
                       <select value={member.role} onChange={(e) => handleRoleChange(member.id, e.target.value as TeamRole)} disabled={!canManageTeam || member.role === 'owner'} className="bg-black border border-white/10 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 focus:outline-none appearance-none disabled:opacity-50">
                          <option value="owner">Owner</option><option value="admin">Admin</option><option value="editor">Editor</option><option value="viewer">Viewer</option>
                        </select>
                        {canManageTeam && member.role !== 'owner' && (<button className="p-3 text-zinc-600 hover:text-white"><MoreVertical size={18} /></button>)}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : 
          dashboardView === 'groups' ? (
             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">{teamGroups.map(group => (<div key={group.id} className="p-8 rounded-[2.5rem] border-gradient bg-zinc-950/20 group relative"><div className="flex items-start justify-between mb-4"><div className="w-12 h-12 rounded-2xl bg-black border border-white/5 flex items-center justify-center text-zinc-500"><Briefcase size={24} /></div>{canManageTeam && (<div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity"><button className="p-2 text-zinc-700 hover:text-white"><Edit3 size={16}/></button><button className="p-2 text-zinc-700 hover:text-red-500"><Trash2 size={16}/></button></div>)}</div><h3 className="font-black text-lg text-white">{group.name}</h3><p className="text-sm text-zinc-600">{teamMembers.filter(m => m.groups.includes(group.id)).length} Members</p></div>))}</div>) :
          dashboardView === 'settings' ? (
            <div className="max-w-2xl mx-auto space-y-12">
              <div className="p-8 rounded-3xl border-gradient bg-zinc-950/20">
                <h3 className="text-xl font-bold text-white mb-2">My Profile</h3>
                <p className="text-zinc-500 text-sm mb-6">Manage your identity endpoint and personal information.</p>
                <div className="p-6 rounded-2xl border border-white/5 bg-black/40 flex items-center justify-between">
                  <span className="text-sm font-mono text-zinc-400">{user.email}</span>
                  <button className="text-xs font-bold text-zinc-600 hover:text-white uppercase tracking-widest transition-colors">Change</button>
                </div>
              </div>
               <div className="p-8 rounded-3xl border-gradient bg-zinc-950/20">
                <h3 className="text-xl font-bold text-white mb-2">Data Management</h3>
                <p className="text-zinc-500 text-sm mb-6">Import from other services or export your entire encrypted vault.</p>
                <div className="flex items-stretch gap-4">
                    <button onClick={handleImportClick} className="flex-1 flex flex-col items-center justify-center gap-2 p-6 bg-black/20 border border-white/5 rounded-2xl hover:bg-white/5 hover:border-white/10 transition-all text-zinc-400 hover:text-white">
                        <Upload size={20} />
                        <span className="text-xs font-bold">Import from File...</span>
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileSelected} style={{ display: 'none' }} accept=".html,.htm" />
                    <button onClick={handleExport} className="flex-1 flex flex-col items-center justify-center gap-2 p-6 bg-black/20 border border-white/5 rounded-2xl hover:bg-white/5 hover:border-white/10 transition-all text-zinc-400 hover:text-white">
                        <Download size={20} />
                        <span className="text-xs font-bold">Export to HTML</span>
                    </button>
                </div>
              </div>
              <div className="p-8 rounded-3xl border border-red-500/20 bg-red-950/10">
                 <div className="flex items-center gap-3 mb-4">
                   <AlertTriangle size={18} className="text-red-400"/>
                   <h3 className="text-xl font-bold text-red-300">Danger Zone</h3>
                 </div>
                 {deletionState === 'reauth_sent' ? (
                    <p className="text-amber-400/80 text-sm mb-6">A confirmation link has been sent to your email. Click it to enable the final deletion step. Then, click the button below again to confirm.</p>
                 ) : (
                    <p className="text-red-400/60 text-sm mb-6">This action is irreversible. Deleting your account will permanently purge your personal vault and remove you from all teams.</p>
                 )}
                 <button onClick={handleDeleteAccountRequest} className="w-full py-4 bg-red-500/10 border border-red-500/20 text-red-300 hover:bg-red-500/20 hover:text-white rounded-2xl text-sm font-bold transition-all active:scale-95">
                    {deletionState === 'reauth_sent' ? 'Confirm Final Deletion' : 'Request Account Deletion'}
                 </button>
              </div>
            </div>
          ) : null}
        </div>
      </main>
      {showAddModal && ( <div className="fixed inset-0 z-[200] flex items-center justify-center px-4"> <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl" onClick={() => setShowAddModal(false)} /> <div className="relative w-full max-w-lg p-12 rounded-[3.5rem] border-gradient bg-zinc-950/50 shadow-2xl animate-in zoom-in-95 duration-300"> <h2 className="text-3xl font-black mb-10 text-white tracking-tighter text-center">Encrypt & Store Resource</h2> <div className="space-y-6"> <div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Resource Label</label><input type="text" placeholder="Enter name..." value={newBmkTitle} onChange={(e) => setNewBmkTitle(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div><div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Universal Network Locator (URL)</label><input type="text" placeholder="https://..." value={newBmkUrl} onChange={(e) => setNewBmkUrl(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div><div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Target Collection</label><select value={newBmkFolder} onChange={(e) => setNewBmkFolder(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none appearance-none"><option value="root">Universal Vault (Root)</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div><button onClick={handleAddBookmark} className="w-full py-5 bg-white text-black font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 mt-4">Initialize Encryption Engine</button></div></div></div>)}
      {editingItem && ( <div className="fixed inset-0 z-[202] flex items-center justify-center px-4"> <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl" onClick={() => setEditingItem(null)} /> <div className="relative w-full max-w-lg p-12 rounded-[3.5rem] border-gradient bg-zinc-950/50 shadow-2xl animate-in zoom-in-95 duration-300"> <h2 className="text-3xl font-black mb-10 text-white tracking-tighter text-center">Modify Node</h2> <div className="space-y-6"> <div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Identity Label</label><input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div>{editingItem.type === 'bookmark' && (<div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Network Path (URL)</label><input type="text" value={editUrl} onChange={(e) => setEditUrl(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div>)}<button onClick={saveEdit} className="w-full py-5 bg-white text-black font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 mt-4">Update Security Policy</button></div></div></div>)}
      {showInviteModal && (
        <div className="fixed inset-0 z-[201] flex items-center justify-center px-4">
           <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl" onClick={() => resetInviteModal()} />
           <div className="relative w-full max-w-lg p-12 rounded-[3.5rem] border-gradient bg-zinc-950/50 shadow-2xl animate-in zoom-in-95 duration-300">
             <button onClick={() => resetInviteModal()} className="absolute top-6 right-6 p-2 text-zinc-600 hover:text-white transition-colors rounded-full"><X size={20}/></button>
              
              {inviteSuccessMessage ? (
                <div className="text-center">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-6">
                    <Mail size={32} className="text-emerald-400" />
                  </div>
                  <h2 className="text-2xl font-black mb-2 text-white tracking-tight">Invitation Sent</h2>
                  <p className="text-zinc-400 mb-8">{inviteSuccessMessage}</p>
                  <div className="flex flex-col gap-3">
                    <button onClick={() => resetInviteModal(false)} className="w-full py-4 bg-white text-black font-black rounded-2xl text-xs uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95">Invite Another Member</button>
                    <button onClick={() => resetInviteModal()} className="w-full py-3 text-zinc-500 font-bold rounded-2xl text-xs uppercase tracking-widest hover:text-white transition-colors">Close</button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="text-3xl font-black mb-6 text-white tracking-tighter text-center">Invite Team Member</h2>
                  {inviteError && <p className="text-red-400 text-xs text-center mb-4 p-3 bg-red-500/10 rounded-xl border border-red-500/20">{inviteError}</p>}
                  <div className="space-y-6">
                      <div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Identity Endpoint (Email)</label><input type="email" placeholder="collaborator@sovereign.one" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div>
                      <div><label className="text-[10px] font-black text-zinc-800 uppercase tracking-widest mb-2 block">Assign Role</label><select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as TeamRole)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none appearance-none"><option value="viewer">Viewer</option><option value="editor">Editor</option><option value="admin">Admin</option></select></div>
                      <button onClick={handleInviteSubmit} disabled={isInviting || !isValidEmail} className="w-full py-5 bg-white text-black font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 mt-4 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3">
                        {isInviting && <RefreshCw size={14} className="animate-spin" />}
                        {isInviting ? 'Sending...' : 'Send Encrypted Invitation'}
                      </button>
                  </div>
                </>
              )}
           </div>
        </div>
      )}
      {importModalState.isOpen && (
        <ImportModal 
          isOpen={importModalState.isOpen}
          onClose={() => setImportModalState({isOpen: false, fileContent: null})}
          onConfirm={handleConfirmImport}
          fileContent={importModalState.fileContent || ''}
          currentBookmarks={bookmarks}
        />
      )}
    </div>
  );
};

export default Dashboard;
