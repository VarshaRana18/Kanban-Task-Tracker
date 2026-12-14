import { useCallback, useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';
import KanbanBoard from '../components/KanbanBoard';
import AuditDrawer from '../components/AuditDrawer';

const getMemberUserId = (member) =>
  member?.user && typeof member.user === 'object' ? member.user._id : member?.user;

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState('');
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] = useState(true);

  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);

  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [auditRefreshTrigger, setAuditRefreshTrigger] = useState(0);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let isMounted = true;

    const loadWorkspaces = async () => {
      try {
        const res = await axiosClient.get('/api/workspaces');
        if (!isMounted) return;
        const list = res.data || [];
        setWorkspaces(list);
        setSelectedWorkspaceId((prev) => {
          if (prev && list.some((w) => w._id === prev)) {
            return prev;
          }
          return list[0]?._id || '';
        });
      } catch (err) {
        if (isMounted) {
          showToast(err.response?.data?.message || 'Failed to load workspaces.', 'error');
        }
      } finally {
        if (isMounted) {
          setIsLoadingWorkspaces(false);
        }
      }
    };

    loadWorkspaces();

    return () => {
      isMounted = false;
    };
  }, [showToast]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w._id === selectedWorkspaceId) || null,
    [workspaces, selectedWorkspaceId]
  );

  const currentUserRole = useMemo(() => {
    if (!activeWorkspace || !user) return null;
    const member = activeWorkspace.members?.find(
      (m) => String(getMemberUserId(m)) === String(user._id)
    );
    return member?.role || null;
  }, [activeWorkspace, user]);

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    setIsCreatingWorkspace(true);
    try {
      const res = await axiosClient.post('/api/workspaces', {
        name: newWorkspaceName.trim(),
      });
      const created = {
        ...res.data,
        members: [
          {
            user: { _id: user._id, name: user.name, email: user.email },
            role: 'ADMIN',
          },
        ],
      };
      setWorkspaces((prev) => [created, ...prev]);
      setSelectedWorkspaceId(created._id);
      setNewWorkspaceName('');
      setShowCreateWorkspace(false);
      showToast(`Workspace "${created.name}" created.`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create workspace.', 'error');
    } finally {
      setIsCreatingWorkspace(false);
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !activeWorkspace) return;

    setIsInviting(true);
    try {
      const res = await axiosClient.post(
        `/api/workspaces/${activeWorkspace._id}/members`,
        { email: inviteEmail.trim() }
      );
      setWorkspaces((prev) =>
        prev.map((ws) => (ws._id === activeWorkspace._id ? res.data : ws))
      );
      setInviteEmail('');
      showToast('Member added to workspace.', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to invite member.', 'error');
    } finally {
      setIsInviting(false);
    }
  };

  const handleTaskChanged = useCallback(() => {
    setAuditRefreshTrigger((prev) => prev + 1);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              Kanban Tracker
            </span>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            {workspaces.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select workspace"
                  value={selectedWorkspaceId}
                  onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                >
                  {workspaces.map((ws) => (
                    <option key={ws._id} value={ws._id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
                {currentUserRole && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                    {currentUserRole}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowCreateWorkspace((prev) => !prev)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              {showCreateWorkspace ? 'Cancel' : '+ New Workspace'}
            </button>

            {showCreateWorkspace && (
              <form onSubmit={handleCreateWorkspace} className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  placeholder="Workspace name"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isCreatingWorkspace}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  Create
                </button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {currentUserRole === 'ADMIN' && activeWorkspace && (
              <form onSubmit={handleInviteMember} className="flex items-center gap-1.5">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Invite member by email"
                  aria-label="Invite member"
                  className="w-48 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isInviting}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60 transition cursor-pointer"
                >
                  {isInviting ? 'Inviting...' : 'Invite Member'}
                </button>
              </form>
            )}

            {activeWorkspace && (
              <button
                type="button"
                onClick={() => setIsAuditOpen((prev) => !prev)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                {isAuditOpen ? 'Hide Audit Log' : 'Audit Log'}
              </button>
            )}

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <span className="text-xs text-slate-600 hidden sm:inline">{user?.name}</span>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {isLoadingWorkspaces ? (
          <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ) : !activeWorkspace ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-lg mx-auto mt-10">
            <h2 className="text-lg font-semibold text-slate-900">No workspaces yet</h2>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              Create your first workspace to start organizing tasks on a Kanban board.
            </p>
            <form onSubmit={handleCreateWorkspace} className="flex items-center gap-2 justify-center">
              <input
                type="text"
                required
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                placeholder="e.g. Product Engineering"
                className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isCreatingWorkspace}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Create Workspace
              </button>
            </form>
          </div>
        ) : (
          <KanbanBoard
            key={activeWorkspace._id}
            workspace={activeWorkspace}
            currentUserRole={currentUserRole}
            onTaskChanged={handleTaskChanged}
            onToast={showToast}
          />
        )}
      </main>

      <AuditDrawer
        isOpen={isAuditOpen}
        workspaceId={activeWorkspace?._id}
        refreshTrigger={auditRefreshTrigger}
        onClose={() => setIsAuditOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-medium opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
