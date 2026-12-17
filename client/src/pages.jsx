import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  PenLine,
  Plus,
  SlidersHorizontal,
  Sunrise,
  Trash2,
} from "lucide-react";
import { DataState, dayKey, displayDate, Empty, tz, useData } from "./common";

const views = {
  all: "All Tasks",
  "my-day": "My Day",
  pending: "Pending",
  completed: "Completed",
  overdue: "Overdue",
  upcoming: "Upcoming",
};
const subtitles = {
  all: "Manage everything on your list.",
  "my-day": "Focus on the tasks you chose today.",
  pending: "See what still needs to get done.",
  completed: "Review your finished tasks.",
  overdue: "Catch up on deadlines that have passed.",
  upcoming: "Plan for deadlines in the next seven days.",
};
export function Heading({ title, subtitle, children }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
export function Add({ open, date, label = "Add task" }) {
  return (
    <button className="primary" onClick={() => open({ mode: "new", date })}>
      <Plus size={18} />
      {label}
    </button>
  );
}
function Rows({ tasks, open, mutate, operation }) {
  return (
    <ul className="rows">
      {tasks.map((task) => {
        const done = task.status === "completed",
          today = task.myDayDate === dayKey();
        const overdue =
          !done && task.dueDate && Date.parse(task.dueDate) < Date.now();
        return (
          <li className={"task-row" + (done ? " done" : "")} key={task._id}>
            <button
              className="complete"
              aria-label={(done ? "Reopen " : "Complete ") + task.title}
              aria-pressed={done}
              disabled={operation}
              onClick={() => mutate(task, done ? "reopen" : "complete")}
            >
              {done && <Check size={15} />}
            </button>
            <div className="task-body">
              <button
                className="task-title"
                onClick={() => open({ mode: "details", task })}
              >
                {task.title}
              </button>
              {task.description && <p>{task.description}</p>}
              <div className="task-meta">
                <span className={"tag " + task.priority}>
                  <Flag size={12} />
                  {task.priority}
                </span>
                <span>{task.category}</span>
                {task.dueDate && (
                  <span className={overdue ? "overdue-text" : ""}>
                    <CalendarDays size={13} />
                    {overdue ? "Overdue · " : ""}
                    {displayDate(task.dueDate)}
                  </span>
                )}
                {task.subtasks.length > 0 && (
                  <span>
                    {task.subtasks.filter((step) => step.completed).length} of{" "}
                    {task.subtasks.length} subtasks
                  </span>
                )}
              </div>
            </div>
            <div className="row-actions">
              <button
                className={"icon" + (today ? " selected" : "")}
                aria-label={
                  (today ? "Remove from" : "Add to") + " My Day · " + task.title
                }
                aria-pressed={today}
                disabled={operation}
                onClick={() => mutate(task, "my-day")}
              >
                <Sunrise size={18} />
              </button>
              <button
                className="icon"
                aria-label={"Edit " + task.title}
                onClick={() => open({ mode: "edit", task })}
              >
                <PenLine size={17} />
              </button>
              <button
                className="icon delete"
                aria-label={"Delete " + task.title}
                disabled={operation}
                onClick={() => mutate(task, "delete")}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
function Pagination({ page, total, set }) {
  if (total <= 25 && page === 1) return null;
  return (
    <div className="pagination">
      <span>
        Page {page} · {total} tasks
      </span>
      <button
        className="icon"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => set(page - 1)}
      >
        <ChevronLeft size={18} />
      </button>
      <button
        className="icon"
        aria-label="Next page"
        disabled={page * 25 >= total}
        onClick={() => set(page + 1)}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
export function TaskList(props) {
  const { view } = useParams();
  const [params, setParams] = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(() =>
    ["status", "priority", "category", "date", "sort"].some((key) =>
      params.has(key),
    ),
  );
  const valid = Object.hasOwn(views, view);
  const query = new URLSearchParams({ view: valid ? view : "all", tz });
  const canFilterStatus = view === "all" || view === "my-day";
  const fields = [
    "q",
    ...(canFilterStatus ? ["status"] : []),
    "priority",
    "category",
    "date",
    "sort",
    "page",
  ];
  fields.forEach((key) => {
    if (params.get(key)) query.set(key, params.get(key));
  });
  const result = useData("/tasks?" + query, props.revision);
  function set(key, value) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (key !== "page") next.delete("page");
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  }
  const select = (label, key, options) => (
    <label>
      {label}
      <select
        value={params.get(key) || ""}
        onChange={(event) => set(key, event.target.value)}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  if (!valid)
    return (
      <div className="empty">
        <strong>View not found</strong>
        <Link to="/tasks/all">Back to All Tasks</Link>
      </div>
    );
  const filterData = result.data ?? result.previousData;
  const categories = [
    ...new Set(
      [...(filterData?.categories || []), params.get("category")].filter(
        Boolean,
      ),
    ),
  ];
  return (
    <>
      <Heading title={views[view]} subtitle={subtitles[view]}>
        <Add open={props.open} />
      </Heading>
      <section className="panel list-panel" aria-label={views[view]}>
        <div className="list-tools">
          <input
            aria-label="Search this view"
            placeholder="Search title or description"
            maxLength={120}
            value={params.get("q") || ""}
            onChange={(event) => set("q", event.target.value)}
          />
          <button
            className="secondary"
            aria-expanded={filterOpen}
            aria-controls={filterOpen ? "task-filters" : undefined}
            onClick={() => setFilterOpen(!filterOpen)}
          >
            <SlidersHorizontal size={16} /> Filters
          </button>
          {fields.some((field) => field !== "page" && params.has(field)) && (
            <button className="text-button" onClick={() => setParams({})}>
              Clear filters
            </button>
          )}
        </div>
        {filterOpen && (
          <div className="filters" id="task-filters">
            {canFilterStatus &&
              select("Status", "status", [
                ["", "Any status"],
                ["pending", "Pending"],
                ["completed", "Completed"],
              ])}
            {select("Priority", "priority", [
              ["", "Any priority"],
              ["high", "High"],
              ["medium", "Medium"],
              ["low", "Low"],
            ])}
            {select("Category", "category", [
              ["", "Any category"],
              ...categories.map((category) => [category, category]),
            ])}
            <label>
              Due date
              <input
                type="date"
                value={params.get("date") || ""}
                onChange={(event) => set("date", event.target.value)}
              />
            </label>
            {select("Sort by", "sort", [
              ["", "Smart order"],
              ["deadline", "Nearest deadline"],
              ["priority", "Priority"],
              ["recent", "Recently created"],
              ["title", "Alphabetical"],
            ])}
          </div>
        )}
        <DataState result={result}>
          {({ tasks, total, page }) => (
            <>
              {tasks.length ? (
                <Rows {...props} tasks={tasks} />
              ) : (
                <Empty
                  title={
                    params.get("q")
                      ? "No matching tasks"
                      : view === "overdue"
                        ? "No overdue tasks"
                        : view === "pending"
                          ? "No pending tasks"
                          : "No tasks in this view"
                  }
                >
                  {params.get("q")
                    ? "Try a different search or clear the filters."
                    : "New tasks and updates will appear here."}
                </Empty>
              )}
              <Pagination
                page={page}
                total={total}
                set={(value) => set("page", value)}
              />
            </>
          )}
        </DataState>
      </section>
    </>
  );
}
export function Calendar(props) {
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dayKey());
  const year = month.getFullYear(),
    index = month.getMonth();
  const first = new Date(year, index, 1),
    last = new Date(year, index + 1, 0);
  const [page, setPage] = useState(1);
  const result = useData(
    "/tasks?" + new URLSearchParams({ tz, date: selected, page: String(page) }),
    props.revision,
  );
  const monthTasks = useData(
    "/dashboard/stats?" +
      new URLSearchParams({ tz, from: dayKey(first), to: dayKey(last) }),
    props.revision,
  );
  const start = (first.getDay() + 6) % 7;
  const selectDate = (value) => {
    setSelected(value);
    setPage(1);
  };
  function move(amount) {
    const next = new Date(year, index + amount, 1);
    setMonth(next);
    selectDate(dayKey(next));
  }
  return (
    <>
      <Heading
        title="Calendar"
        subtitle="See deadlines on your local calendar."
      >
        <Add open={props.open} date={selected} />
      </Heading>
      <section className="panel calendar">
        <div className="section-head">
          <h2>{displayDate(first, { month: "long", year: "numeric" })}</h2>
          <div className="calendar-controls">
            <button
              className="icon"
              aria-label="Previous month"
              onClick={() => move(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="secondary"
              onClick={() => {
                setMonth(new Date());
                selectDate(dayKey());
              }}
            >
              Today
            </button>
            <button
              className="icon"
              aria-label="Next month"
              onClick={() => move(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        {monthTasks.error && (
          <p role="alert" className="error">
            {monthTasks.error}
          </p>
        )}
        <div className="calendar-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <span className="weekday" key={day}>
              {day}
            </span>
          ))}
          {Array.from(
            { length: Math.ceil((start + last.getDate()) / 7) * 7 },
            (_, i) => {
              const date = new Date(year, index, i - start + 1),
                key = dayKey(date),
                count = monthTasks.data?.dates?.[key] || 0;
              return (
                <button
                  key={key}
                  className={
                    (date.getMonth() !== index ? "outside " : "") +
                    (key === selected ? "active" : "")
                  }
                  aria-pressed={key === selected}
                  aria-current={key === dayKey() ? "date" : undefined}
                  aria-label={
                    displayDate(date, { dateStyle: "full" }) +
                    (count ? ", " + count + " tasks" : "")
                  }
                  onClick={() => {
                    if (date.getMonth() !== index) setMonth(date);
                    selectDate(key);
                  }}
                >
                  <span>{date.getDate()}</span>
                  {count > 0 && (
                    <small>
                      {count}
                      <span className="calendar-task-label">
                        {" "}
                        {count === 1 ? "task" : "tasks"}
                      </span>
                    </small>
                  )}
                </button>
              );
            },
          )}
        </div>
      </section>
      <section className="panel compact">
        <h2>{displayDate(selected + "T12:00:00", { dateStyle: "full" })}</h2>
        <DataState result={result}>
          {({ tasks, total }) => (
            <>
              {tasks.length ? (
                <Rows {...props} tasks={tasks} />
              ) : (
                <Empty title="No deadlines on this date" />
              )}
              <Pagination page={page} total={total} set={setPage} />
            </>
          )}
        </DataState>
      </section>
    </>
  );
}
