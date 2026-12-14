import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

const ACTION_BADGES = {
  TASK_CREATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  TASK_DELETED: 'bg-rose-50 text-rose-700 border-rose-200',
  UPDATE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TASK_UPDATED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const formatActionDescription = (log) => {
  if (log.action === 'TASK_CREATED') {
    return 'created task';
  }
  if (log.action === 'TASK_DELETED') {
    return 'deleted task';
  }
  if (log.updatedFields && log.updatedFields.length > 0) {
    return `updated ${log.updatedFields.join(', ')}`;
  }
  return 'updated task';
};

function AuditDrawerPanel({ workspaceId, refreshTrigger, onClose }) {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!workspaceId) return;
    let isMounted = true;

    const loadLogs = async () => {
      try {
        const res = await axiosClient.get(`/api/workspaces/${workspaceId}/logs`);
        if (isMounted) {
          setLogs(res.data || []);
          setError('');
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Failed to load activity logs.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadLogs();

    return () => {
      isMounted = false;
    };
  }, [workspaceId, refreshTrigger]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Workspace activity timeline"
        className="relative z-50 w-full max-w-md bg-white border-l border-slate-200 shadow-xl flex flex-col h-full"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Activity Timeline</h2>
            <p className="text-xs text-slate-500">Latest 30 workspace audit events</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {isLoading && logs.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-16 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400">
              No activity recorded in this workspace yet.
            </div>
          ) : (
            <ol className="relative border-l border-slate-200 ml-2 space-y-5">
              {logs.map((log) => {
                const actorName = log.actor?.name || 'Someone';
                const taskTitle = log.task?.title || log.changes?.title || 'Task';
                const badgeClass =
                  ACTION_BADGES[log.action] || 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <li key={log._id} className="pl-5 relative">
                    <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-white border-2 border-indigo-500" />
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${badgeClass}`}
                      >
                        {log.action}
                      </span>
                      <time className="text-[11px] text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </time>
                    </div>
                    <p className="text-sm text-slate-700">
                      <span className="font-medium text-slate-900">{actorName}</span>{' '}
                      {formatActionDescription(log)}{' '}
                      <span className="font-medium text-slate-900">&ldquo;{taskTitle}&rdquo;</span>
                    </p>
                    {log.changes &&
                      typeof log.changes === 'object' &&
                      log.action !== 'TASK_CREATED' &&
                      log.action !== 'TASK_DELETED' &&
                      Object.keys(log.changes).length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {Object.entries(log.changes).map(([field, val]) => (
                            <span
                              key={field}
                              className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                            >
                              {field}: {val === null ? 'unassigned' : String(val)}
                            </span>
                          ))}
                        </div>
                      )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function AuditDrawer({ isOpen, workspaceId, refreshTrigger, onClose }) {
  if (!isOpen || !workspaceId) {
    return null;
  }

  return (
    <AuditDrawerPanel
      key={workspaceId}
      workspaceId={workspaceId}
      refreshTrigger={refreshTrigger}
      onClose={onClose}
    />
  );
}
