import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  CircleCheck,
  Clock3,
  Eye,
  EyeOff,
  Flag,
  House,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings2,
  Sun,
  Sunrise,
  TriangleAlert,
  X,
} from "lucide-react";
import { api, message, useAuth, useTheme } from "./session";
import { dayKey, initials, Logo, tz } from "./common";
import TaskDialog from "./TaskDialog";
import { TaskList, Calendar } from "./pages";
import { Settings } from "./settings";
import { lazy, Suspense } from "react";
const Dashboard = lazy(() =>
  import("./reports").then((module) => ({ default: module.Dashboard })),
);
const Analytics = lazy(() =>
  import("./reports").then((module) => ({ default: module.Analytics })),
);

const navigation = [
  ["/", "Dashboard", House],
  ["/tasks/my-day", "My Day", Sunrise],
  ["/tasks/all", "All Tasks", ListTodo],
  ["/tasks/pending", "Pending", Clock3],
  ["/tasks/upcoming", "Upcoming", ArrowRight],
  ["/tasks/overdue", "Overdue", TriangleAlert],
  ["/tasks/completed", "Completed", CircleCheck],
  ["/calendar", "Calendar", CalendarDays],
  ["/analytics", "Analytics", ChartNoAxesColumn],
  ["/settings", "Settings", Settings2],
];
function AuthPage({ register = false }) {
  const { signIn, sessionError } = useAuth();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (register && values.password !== values.confirmPassword) {
      setError("Passwords must match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signIn(register ? "register" : "login", values);
    } catch (error) {
      setError(message(error));
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell">
      <section className="auth-visual">
        <Logo />
        <div>
          <span className="auth-symbol">
            <Flag size={44} strokeWidth={1.4} />
          </span>
          <p className="auth-title">
            Make time for
            <br />
            what matters.
          </p>
          <p>Keep your tasks, deadlines, and plans in one private workspace.</p>
        </div>
        <span className="auth-caption">PERSONAL TASK MANAGER</span>
      </section>
      <section className="auth-form">
        <Logo />
        <div className="auth-card">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p className="muted">
            {register
              ? "Set up your personal workspace."
              : "Sign in to see your tasks and plan your day."}
          </p>
          <form className="form-stack" onSubmit={submit}>
            {register && (
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                autoComplete="email"
                type="email"
                placeholder="you@example.com"
                required
                maxLength={254}
              />
            </label>
            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <span className="password-wrap">
                <input
                  id="auth-password"
                  name="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  type={show ? "text" : "password"}
                  required
                  minLength={register ? 8 : undefined}
                  maxLength={72}
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </div>
            {register && (
              <>
                <small>
                  Use at least 8 characters and no more than 72 UTF-8 bytes.
                </small>
                <label>
                  Confirm password
                  <input
                    name="confirmPassword"
                    type={show ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    maxLength={72}
                  />
                </label>
              </>
            )}
            {(error || sessionError) && (
              <p role="alert" className="error">
                {error || sessionError}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to Daymark?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
function Workbench() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [revision, refresh] = useState(0);
  const [notice, setNotice] = useState("");
  const [operation, setOperation] = useState(false);
  const undoKey = "daymark-undo-" + user.id;
  const [undo, setUndo] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(undoKey) || "null");
      return saved && Date.parse(saved.until) > Date.now() ? saved : null;
    } catch {
      return null;
    }
  });
  const searchRef = useRef(null);
  const menuButton = useRef(null);
  const drawerClose = useRef(null);
  const sidebar = useRef(null);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const title =
    navigation.find(([url]) => location.pathname === url)?.[1] || "Daymark";
  const avatar = initials(user.name);
  useEffect(() => {
    if (!drawer) return;
    const mobile = window.matchMedia("(max-width: 850px)");
    const opener = menuButton.current;
    const closeOnDesktop = () => {
      if (!mobile.matches) setDrawer(false);
    };
    mobile.addEventListener("change", closeOnDesktop);
    drawerClose.current?.focus();
    return () => {
      mobile.removeEventListener("change", closeOnDesktop);
      if (mobile.matches) opener?.focus();
    };
  }, [drawer]);
  function trapDrawerFocus(event) {
    if (!drawer || event.key !== "Tab") return;
    const controls = [
      ...sidebar.current.querySelectorAll("a[href], button:enabled"),
    ].filter((control) => control.getClientRects().length);
    const first = controls.at(0),
      last = controls.at(-1);
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape") setDrawer(false);
      if (
        drawer ||
        dialog ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.target.closest?.("input,textarea,select,[contenteditable]")
      )
        return;
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        setDialog({ mode: "new" });
      }
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [dialog, drawer]);
  useEffect(() => {
    if (!undo) return;
    sessionStorage.setItem(undoKey, JSON.stringify(undo));
    const timeout = setTimeout(
      () => {
        sessionStorage.removeItem(undoKey);
        setUndo(null);
      },
      Math.max(0, Date.parse(undo.until) - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [undo, undoKey]);
  async function mutate(task, action) {
    setNotice("");
    setOperation(true);
    try {
      const path = "/tasks/" + task._id;
      if (action === "delete") {
        const response = await api.delete(path);
        setUndo({ id: task._id, until: response.data.undoUntil });
      } else
        await api.patch(
          path + "/" + action,
          action === "my-day"
            ? { selected: task.myDayDate !== dayKey(), tz }
            : undefined,
        );
      if (action === "restore") {
        sessionStorage.removeItem(undoKey);
        setUndo(null);
      }
      refresh((value) => value + 1);
    } catch (error) {
      setNotice(message(error));
    } finally {
      setOperation(false);
    }
  }
  async function signOut() {
    setDrawer(false);
    try {
      await logout();
      sessionStorage.removeItem(undoKey);
    } catch (error) {
      setNotice(message(error));
    }
  }
  const props = { revision, operation, mutate, open: setDialog };
  return (
    <div className={"workbench" + (collapsed ? " collapsed" : "")}>
      {drawer && (
        <button
          className="drawer-shade"
          onClick={() => setDrawer(false)}
          tabIndex={-1}
          aria-hidden="true"
        />
      )}
      <aside
        ref={sidebar}
        id="workspace-navigation"
        className={"sidebar" + (drawer ? " drawer-open" : "")}
        role={drawer ? "dialog" : undefined}
        aria-modal={drawer || undefined}
        aria-label={drawer ? "Workspace navigation" : undefined}
        onKeyDown={trapDrawerFocus}
      >
        <div className="sidebar-head">
          <Link
            to="/"
            onClick={() => setDrawer(false)}
            aria-label="Daymark dashboard"
          >
            <Logo />
          </Link>
          <button
            className="icon collapse"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon mobile"
            ref={drawerClose}
            aria-label="Close navigation"
            onClick={() => setDrawer(false)}
          >
            <X size={20} />
          </button>
        </div>
        <button
          className="primary sidebar-add"
          onClick={() => {
            setDrawer(false);
            setDialog({ mode: "new" });
          }}
          aria-label="Add task"
        >
          <Plus size={20} />
          <span>Add task</span>
        </button>
        <nav aria-label="Main navigation">
          {navigation.map(([url, label, Icon], index) => (
            <NavLink
              key={url}
              to={url}
              end
              onClick={() => setDrawer(false)}
              aria-label={label}
              title={label}
              className={index === 7 ? "nav-divider" : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <Link
            to="/settings"
            onClick={() => setDrawer(false)}
            aria-label="Profile settings"
          >
            <span className="avatar">{avatar}</span>
            <span className="user-name">
              {user.name}
              <small>Personal workspace</small>
            </span>
          </Link>
          <button className="icon" aria-label="Sign out" onClick={signOut}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="main-area" inert={drawer}>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <header className="topbar">
          <button
            className="icon mobile"
            ref={menuButton}
            aria-label="Open navigation"
            aria-controls="workspace-navigation"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <Menu size={21} />
          </button>
          <span className="breadcrumb">{title}</span>
          <form
            role="search"
            className="global-search"
            onSubmit={(event) => {
              event.preventDefault();
              navigate(
                "/tasks/all" +
                  (search.trim()
                    ? "?" + new URLSearchParams({ q: search.trim() })
                    : ""),
              );
            }}
          >
            <Search size={17} />
            <input
              ref={searchRef}
              maxLength={120}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search all tasks"
              placeholder="Search tasks…"
            />
            <kbd>/</kbd>
          </form>
          <button
            className="icon theme"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            aria-label={
              "Switch to " + (theme === "light" ? "dark" : "light") + " mode"
            }
          >
            {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
          </button>
          <Link className="avatar" to="/settings" aria-label="Profile settings">
            {avatar}
          </Link>
        </header>
        <main className="content" id="main-content" tabIndex={-1}>
          {notice && (
            <div className="notice error" role="alert">
              {notice}
              <button
                className="icon"
                aria-label="Dismiss error"
                onClick={() => setNotice("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <Suspense fallback={<p role="status">Loading view…</p>}>
            <Routes>
              <Route index element={<Dashboard {...props} user={user} />} />
              <Route
                path="tasks/:view"
                element={<TaskList key={location.pathname} {...props} />}
              />
              <Route path="calendar" element={<Calendar {...props} />} />
              <Route
                path="analytics"
                element={<Analytics revision={revision} />}
              />
              <Route path="settings" element={<Settings logout={signOut} />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      {dialog && (
        <TaskDialog
          task={dialog.task}
          mode={dialog.mode}
          defaultDate={dialog.date}
          onClose={() => setDialog(null)}
          onSaved={() => {
            refresh((value) => value + 1);
            setDialog(null);
          }}
        />
      )}
      {undo && (
        <div className="toast" role="status" inert={drawer}>
          Task deleted{" "}
          <button
            disabled={operation}
            onClick={() => mutate({ _id: undo.id }, "restore")}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
export function NotFound() {
  return (
    <section className="empty">
      <strong>Page not found</strong>
      <Link to="/">Back to Daymark</Link>
    </section>
  );
}
export default function App() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <main className="boot">
        <Logo />
        <p role="status">Opening your workspace…</p>
      </main>
    );
  if (user)
    return (
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Workbench key={user.id} />} />
      </Routes>
    );
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/register" element={<AuthPage key="register" register />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
