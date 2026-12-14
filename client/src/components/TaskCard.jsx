const PRIORITY_STYLES = {
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  HIGH: 'bg-rose-50 text-rose-700 border-rose-200',
};

const COLUMN_ORDER = ['TODO', 'IN_PROGRESS', 'DONE'];

const COLUMN_LABELS = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

export default function TaskCard({
  task,
  members = [],
  currentUserRole,
  onMove,
  onUpdateField,
  onDelete,
}) {
  const currentIdx = COLUMN_ORDER.indexOf(task.status);
  const prevStatus = currentIdx > 0 ? COLUMN_ORDER[currentIdx - 1] : null;
  const nextStatus = currentIdx < COLUMN_ORDER.length - 1 ? COLUMN_ORDER[currentIdx + 1] : null;

  const assigneeId =
    task.assignee && typeof task.assignee === 'object' ? task.assignee._id : task.assignee || '';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs hover:border-slate-300 transition">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
            PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.MEDIUM
          }`}
        >
          {task.priority}
        </span>

        {currentUserRole === 'ADMIN' && (
          <button
            type="button"
            onClick={() => onDelete(task)}
            title="Delete task"
            className="text-xs text-slate-400 hover:text-rose-600 transition cursor-pointer px-1"
          >
            Delete
          </button>
        )}
      </div>

      <h4 className="text-sm font-medium text-slate-900 leading-snug">{task.title}</h4>

      {task.description && (
        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{task.description}</p>
      )}

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <select
          aria-label={`Assignee for ${task.title}`}
          value={assigneeId}
          onChange={(e) => onUpdateField(task, { assignee: e.target.value || null })}
          className="max-w-[140px] truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Unassigned</option>
          {members.map((member) => {
            const memberUser = member.user && typeof member.user === 'object' ? member.user : null;
            const id = memberUser ? memberUser._id : member.user;
            const label = memberUser ? memberUser.name || memberUser.email : id;
            return (
              <option key={id} value={id}>
                {label}
              </option>
            );
          })}
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!prevStatus}
            onClick={() => prevStatus && onMove(task, prevStatus)}
            title={prevStatus ? `Move to ${COLUMN_LABELS[prevStatus]}` : 'Already in first column'}
            aria-label={`Move ${task.title} left`}
            className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-white disabled:cursor-not-allowed transition cursor-pointer"
          >
            ←
          </button>
          <button
            type="button"
            disabled={!nextStatus}
            onClick={() => nextStatus && onMove(task, nextStatus)}
            title={nextStatus ? `Move to ${COLUMN_LABELS[nextStatus]}` : 'Already in last column'}
            aria-label={`Move ${task.title} right`}
            className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-white disabled:cursor-not-allowed transition cursor-pointer"
          >
            →
          </button>
        </div>
      </div>
    </div>
  );
}
