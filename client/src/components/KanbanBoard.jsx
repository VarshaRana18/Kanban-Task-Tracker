import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import TaskCard from './TaskCard';

const COLUMNS = [
  { key: 'TODO', label: 'To Do', dotColor: 'bg-slate-400' },
  { key: 'IN_PROGRESS', label: 'In Progress', dotColor: 'bg-indigo-500' },
  { key: 'DONE', label: 'Done', dotColor: 'bg-emerald-500' },
];

export default function KanbanBoard({
  workspace,
  currentUserRole,
  onTaskChanged,
  onToast,
}) {
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [assignee, setAssignee] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const workspaceId = workspace?._id;
  const members = workspace?.members || [];

  useEffect(() => {
    if (!workspaceId) return;
    let isMounted = true;

    const loadTasks = async () => {
      try {
        const res = await axiosClient.get(`/api/workspaces/${workspaceId}/tasks`);
        if (isMounted) {
          setTasks(res.data || []);
        }
      } catch (err) {
        if (isMounted) {
          onToast?.(err.response?.data?.message || 'Failed to load workspace tasks.', 'error');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadTasks();

    return () => {
      isMounted = false;
    };
  }, [workspaceId, onToast]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim() || !workspaceId) return;

    setIsCreating(true);
    try {
      const res = await axiosClient.post(`/api/workspaces/${workspaceId}/tasks`, {
        title: title.trim(),
        description: description.trim(),
        priority,
        assignee: assignee || null,
      });
      setTasks((prev) => [res.data, ...prev]);
      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setAssignee('');
      onTaskChanged?.();
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Failed to create task.', 'error');
    } finally {
      setIsCreating(false);
    }
  };

  // Optimistic UI move between columns
  const handleMoveTask = async (task, nextStatus) => {
    const previousTask = task;

    setTasks((prev) =>
      prev.map((item) => (item._id === task._id ? { ...item, status: nextStatus } : item))
    );

    try {
      const res = await axiosClient.patch(
        `/api/workspaces/${workspaceId}/tasks/${task._id}`,
        { status: nextStatus }
      );
      setTasks((prev) => prev.map((item) => (item._id === task._id ? res.data : item)));
      onTaskChanged?.();
    } catch (err) {
      setTasks((prev) => prev.map((item) => (item._id === task._id ? previousTask : item)));
      onToast?.(
        err.response?.data?.message || 'Failed to move task. Changes were reverted.',
        'error'
      );
    }
  };

  const handleUpdateField = async (task, updates) => {
    const previousTask = task;

    if ('assignee' in updates) {
      const matchedMember = members.find((m) => {
        const id = m.user && typeof m.user === 'object' ? m.user._id : m.user;
        return id === updates.assignee;
      });
      const optimisticAssignee = matchedMember?.user || null;
      setTasks((prev) =>
        prev.map((item) =>
          item._id === task._id ? { ...item, assignee: optimisticAssignee } : item
        )
      );
    }

    try {
      const res = await axiosClient.patch(
        `/api/workspaces/${workspaceId}/tasks/${task._id}`,
        updates
      );
      setTasks((prev) => prev.map((item) => (item._id === task._id ? res.data : item)));
      onTaskChanged?.();
    } catch (err) {
      setTasks((prev) => prev.map((item) => (item._id === task._id ? previousTask : item)));
      onToast?.(
        err.response?.data?.message || 'Failed to update task. Changes were reverted.',
        'error'
      );
    }
  };

  const handleDeleteTask = async (task) => {
    const previousTasks = tasks;
    setTasks((prev) => prev.filter((item) => item._id !== task._id));

    try {
      await axiosClient.delete(`/api/workspaces/${workspaceId}/tasks/${task._id}`);
      onTaskChanged?.();
    } catch (err) {
      setTasks(previousTasks);
      onToast?.(err.response?.data?.message || 'Failed to delete task.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateTask}
        className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a new task title..."
            className="md:col-span-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="md:col-span-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
          />
          <select
            aria-label="New task priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:bg-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="LOW">Low Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="HIGH">High Priority</option>
          </select>
          <select
            aria-label="New task assignee"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:bg-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Unassigned</option>
            {members.map((member) => {
              const memberUser =
                member.user && typeof member.user === 'object' ? member.user : null;
              const id = memberUser ? memberUser._id : member.user;
              const label = memberUser ? memberUser.name || memberUser.email : id;
              return (
                <option key={id} value={id}>
                  {label}
                </option>
              );
            })}
          </select>
          <button
            type="submit"
            disabled={isCreating}
            className="md:col-span-1 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
          >
            {isCreating ? '...' : 'Add'}
          </button>
        </div>
      </form>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {COLUMNS.map((col) => (
            <div
              key={col.key}
              className="bg-slate-100/70 border border-slate-200/80 rounded-xl p-4 h-64 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {COLUMNS.map((column) => {
            const columnTasks = tasks.filter((task) => task.status === column.key);

            return (
              <section
                key={column.key}
                className="bg-slate-100/70 border border-slate-200/80 rounded-xl p-3.5 min-h-[420px]"
              >
                <div className="flex items-center justify-between px-1 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${column.dotColor}`} />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                      {column.label}
                    </h3>
                  </div>
                  <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-600">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {columnTasks.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-white/50 py-8 text-center text-xs text-slate-400">
                      No tasks in {column.label}
                    </div>
                  ) : (
                    columnTasks.map((task) => (
                      <TaskCard
                        key={task._id}
                        task={task}
                        members={members}
                        currentUserRole={currentUserRole}
                        onMove={handleMoveTask}
                        onUpdateField={handleUpdateField}
                        onDelete={handleDeleteTask}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
