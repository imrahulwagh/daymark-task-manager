import { useEffect, useRef, useState } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import { api, message } from "./session";
import { dayKey, displayDate } from "./common";
const timeKey = (date) => new Date(date).toTimeString().slice(0, 5);
export default function TaskDialog({
  task,
  mode,
  defaultDate,
  onClose,
  onSaved,
}) {
  const ref = useRef(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState(task?.subtasks || []);
  const details = mode === "details";
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = form.get("date"),
      time = form.get("time");
    if (Boolean(date) !== Boolean(time)) {
      setError("Enter both a due date and a time, or leave both empty.");
      return;
    }
    const deadline = date ? new Date(date + "T" + time) : null;
    if (deadline && (dayKey(deadline) !== date || timeKey(deadline) !== time)) {
      setError("Choose a valid local deadline.");
      return;
    }
    const data = {
      title: form.get("title"),
      description: form.get("description"),
      priority: form.get("priority"),
      category: form.get("category"),
      dueDate: deadline?.toISOString() || null,
      myDayDate: form.has("today") ? dayKey() : null,
      subtasks: steps,
    };
    setBusy(true);
    setError("");
    try {
      await (task
        ? api.patch("/tasks/" + task._id, data)
        : api.post("/tasks", data));
      onSaved();
    } catch (error) {
      setError(message(error));
      setBusy(false);
    }
  }
  const update = (index, change) =>
    setSteps((current) =>
      current.map((step, i) => (i === index ? { ...step, ...change } : step)),
    );
  return (
    <dialog
      ref={ref}
      className="task-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="task-dialog-title"
    >
      <div className="dialog-head">
        <h2 id="task-dialog-title">
          {details ? task.title : task ? "Edit task" : "New task"}
        </h2>
        <button
          className="icon"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {details ? (
        <div className="detail">
          <p>{task.description || "No description"}</p>
          <dl>
            <dt>Status</dt>
            <dd>{task.status}</dd>
            <dt>Priority</dt>
            <dd>{task.priority}</dd>
            <dt>Category</dt>
            <dd>{task.category}</dd>
            <dt>Deadline</dt>
            <dd>{task.dueDate ? displayDate(task.dueDate) : "No deadline"}</dd>
            <dt>Created</dt>
            <dd>{displayDate(task.createdAt)}</dd>
            <dt>Updated</dt>
            <dd>{displayDate(task.updatedAt)}</dd>
            {task.completedAt && (
              <>
                <dt>Completed</dt>
                <dd>{displayDate(task.completedAt)}</dd>
              </>
            )}
          </dl>
          {task.subtasks.length > 0 && (
            <ul>
              {task.subtasks.map((step, i) => (
                <li key={i}>
                  {step.completed ? "Done" : "Open"} · {step.title}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="form-stack">
          <label>
            Title
            <input
              name="title"
              defaultValue={task?.title}
              required
              maxLength={120}
              placeholder="What needs to get done?"
            />
          </label>
          <label>
            Description
            <textarea
              name="description"
              defaultValue={task?.description}
              maxLength={3000}
              rows={3}
              placeholder="Add details or notes"
            />
          </label>
          <div className="form-grid">
            <label>
              Priority
              <select name="priority" defaultValue={task?.priority || "medium"}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label>
              Category
              <input
                name="category"
                defaultValue={task?.category || "Personal"}
                required
                maxLength={40}
                list="task-categories"
              />
              <datalist id="task-categories">
                {["Personal", "Work", "Study", "Home", "Health"].map(
                  (value) => (
                    <option key={value} value={value} />
                  ),
                )}
              </datalist>
            </label>
          </div>
          <div className="form-grid">
            <label>
              Due date
              <input
                name="date"
                type="date"
                defaultValue={
                  task?.dueDate ? dayKey(new Date(task.dueDate)) : defaultDate
                }
              />
            </label>
            <label>
              Due time
              <input
                name="time"
                type="time"
                defaultValue={
                  task?.dueDate
                    ? timeKey(task.dueDate)
                    : defaultDate
                      ? "17:00"
                      : undefined
                }
              />
            </label>
          </div>
          <fieldset>
            <legend>Subtasks</legend>
            {steps.map((step, index) => (
              <div className="step" key={step._id || index}>
                <input
                  type="checkbox"
                  aria-label={"Complete subtask " + (index + 1)}
                  checked={step.completed}
                  onChange={(event) =>
                    update(index, { completed: event.target.checked })
                  }
                />
                <input
                  aria-label={"Subtask " + (index + 1)}
                  value={step.title}
                  required
                  maxLength={120}
                  onChange={(event) =>
                    update(index, { title: event.target.value })
                  }
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={"Remove subtask " + (index + 1)}
                  onClick={() => setSteps(steps.filter((_, i) => i !== index))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="text-button"
              disabled={steps.length >= 30}
              onClick={() =>
                setSteps([...steps, { title: "", completed: false }])
              }
            >
              <Plus size={16} /> Add a subtask
            </button>
          </fieldset>
          <label className="inline">
            <input
              type="checkbox"
              name="today"
              defaultChecked={task?.myDayDate === dayKey()}
            />{" "}
            Add to My Day
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button
              type="button"
              className="secondary"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : task ? "Save changes" : "Create task"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
