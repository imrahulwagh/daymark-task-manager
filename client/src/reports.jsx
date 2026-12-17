import { Link } from "react-router-dom";
import {
  ArrowRight,
  CircleCheck,
  Clock3,
  ListTodo,
  TriangleAlert,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DataState, dayKey, displayDate, Empty, tz, useData } from "./common";
import { Add, Heading } from "./pages";
const summaries = [
  ["total", "Total tasks", "all", ListTodo, "green"],
  ["pending", "Pending", "pending", Clock3, "amber"],
  ["completed", "Completed", "completed", CircleCheck, "green"],
  ["overdue", "Overdue", "overdue", TriangleAlert, "red"],
];
function Summary({ stats }) {
  return (
    <div className="summary-grid">
      {summaries.map(([key, label, route, Icon, color]) => (
        <Link className="summary panel" key={key} to={"/tasks/" + route}>
          <span className={"summary-icon " + color}>
            <Icon size={19} />
          </span>
          <ArrowRight className="summary-arrow" size={17} />
          <strong>{stats[key]}</strong>
          <span>{label}</span>
        </Link>
      ))}
    </div>
  );
}
function Activity({ week }) {
  return (
    <div
      className="chart"
      role="img"
      aria-label={week
        .map((point) => point.date + ": " + point.completed + " completed")
        .join(", ")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={week} margin={{ left: -20, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="date"
            tickFormatter={(value) =>
              displayDate(value + "T12:00:00", { weekday: "short" })
            }
            tickLine={false}
            axisLine={false}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <Tooltip
            labelFormatter={(label) =>
              displayDate(label + "T12:00:00", { dateStyle: "medium" })
            }
            contentStyle={{
              background: "var(--surface)",
              color: "var(--text)",
              borderColor: "var(--line)",
            }}
          />
          <Bar
            dataKey="completed"
            name="Completed tasks"
            fill="var(--chart)"
            radius={[5, 5, 0, 0]}
            maxBarSize={34}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
function CompactTasks({ title, tasks, open, link }) {
  return (
    <section className="panel compact">
      <div className="section-head">
        <h2>{title}</h2>
        <Link className="text-button" to={link}>
          View tasks <ArrowRight size={15} />
        </Link>
      </div>
      {tasks.length === 0 ? (
        <Empty title="Nothing scheduled here" />
      ) : (
        <ul>
          {tasks.map((task) => (
            <li key={task._id}>
              <button
                className="text-button"
                onClick={() => open({ mode: "details", task })}
              >
                {task.title}
              </button>
              <small>
                {task.dueDate ? displayDate(task.dueDate) : "No deadline"}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function Dashboard({ user, open, revision }) {
  const result = useData(
    "/dashboard/stats?" + new URLSearchParams({ tz }),
    revision,
  );
  return (
    <>
      <Heading
        title={"Hello, " + user.name.split(" ")[0]}
        subtitle={displayDate(new Date(), { dateStyle: "full" })}
      >
        <Add open={open} label="Quick add" />
      </Heading>
      <DataState result={result}>
        {(stats) => (
          <>
            <Summary stats={stats} />
            <div className="dashboard-grid">
              <section className="panel activity">
                <div className="section-head">
                  <h2>Weekly activity</h2>
                  <Link className="text-button" to="/analytics">
                    Analytics <ArrowRight size={15} />
                  </Link>
                </div>
                <p className="muted">
                  Tasks completed over the last seven days
                </p>
                <Activity week={stats.week} />
              </section>
              <section className="panel today">
                <h2>Today's progress</h2>
                <p className="muted">Tasks with a deadline today</p>
                <strong>
                  {stats.todayCompleted}
                  <small> / {stats.todayTotal}</small>
                </strong>
                <progress
                  aria-label="Today's progress"
                  value={stats.todayCompleted}
                  max={stats.todayTotal || 1}
                />
                <Link className="text-button" to="/tasks/my-day">
                  Open My Day <ArrowRight size={16} />
                </Link>
              </section>
            </div>
            <div className="dashboard-grid">
              <CompactTasks
                title="Due today"
                tasks={stats.todayTasks}
                open={open}
                link={"/tasks/all?date=" + dayKey()}
              />
              <CompactTasks
                title="Upcoming deadlines"
                tasks={stats.upcoming}
                open={open}
                link="/tasks/upcoming"
              />
            </div>
            <CompactTasks
              title="High priority"
              tasks={stats.high}
              open={open}
              link="/tasks/pending?priority=high"
            />
          </>
        )}
      </DataState>
    </>
  );
}
export function Analytics({ revision }) {
  const result = useData(
    "/dashboard/stats?" + new URLSearchParams({ tz }),
    revision,
  );
  return (
    <>
      <Heading
        title="Analytics"
        subtitle="See your completion habits and workload."
      />
      <DataState result={result}>
        {(stats) => (
          <>
            <Summary stats={stats} />
            {stats.total === 0 ? (
              <section className="panel">
                <Empty title="No analytics data yet">
                  Add tasks to see your activity here.
                </Empty>
              </section>
            ) : (
              <>
                <div className="dashboard-grid">
                  <section className="panel activity">
                    <h2>Weekly completions</h2>
                    <Activity week={stats.week} />
                  </section>
                  <section className="panel today">
                    <h2>Completion rate</h2>
                    <strong>
                      {Math.round((stats.completed / stats.total) * 100)}%
                    </strong>
                    <progress
                      value={stats.completed}
                      max={stats.total}
                      aria-label="Overall completion rate"
                    />
                    <p>
                      {stats.pending} pending · {stats.completed} completed
                    </p>
                  </section>
                </div>
                <section className="panel activity">
                  <h2>Priority distribution</h2>
                  <div className="distribution">
                    {stats.priority.map((item) => (
                      <div key={item.name}>
                        <span className={"tag " + item.name}>{item.name}</span>
                        <progress
                          value={item.count}
                          max={stats.total}
                          aria-label={item.name + " priority"}
                        />
                        <strong>{item.count}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </DataState>
    </>
  );
}
