import { useState } from "react";
import { Download } from "lucide-react";
import { api, message, useAuth, useTheme } from "./session";
import { displayDate, initials } from "./common";
import { Heading } from "./pages";
export function Settings({ logout }) {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [result, setResult] = useState({});
  const [busy, setBusy] = useState("");
  async function save(event, type) {
    event.preventDefault();
    const form = event.currentTarget,
      values = Object.fromEntries(new FormData(form));
    if (!values.currentPassword && type === "profile")
      delete values.currentPassword;
    setBusy(type);
    setResult({});
    try {
      const response = await api.patch("/users/" + type, values);
      if (type === "profile") setUser(response.data.user);
      form.reset();
      setResult({
        type,
        text:
          type === "profile"
            ? "Profile saved."
            : "Password changed. Other sessions have ended.",
      });
    } catch (error) {
      setResult({ type, text: message(error), error: true });
    } finally {
      setBusy("");
    }
  }
  async function download() {
    setBusy("export");
    setResult({});
    try {
      const response = await api.get("/tasks/export", { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "daymark-tasks.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setResult({ type: "export", text: message(error), error: true });
    } finally {
      setBusy("");
    }
  }
  const feedback = (type) =>
    result.type === type && (
      <p
        className={result.error ? "error" : "success"}
        role={result.error ? "alert" : "status"}
      >
        {result.text}
      </p>
    );
  return (
    <>
      <Heading
        title="Settings"
        subtitle="Manage your profile, sign-in, and workspace preferences."
      />
      <section className="panel settings-profile">
        <span className="avatar large">{initials(user.name)}</span>
        <div>
          <h2>{user.name}</h2>
          <p>
            {user.email} · Joined{" "}
            {displayDate(user.createdAt, { dateStyle: "medium" })}
          </p>
        </div>
      </section>
      <div className="settings-grid">
        <section className="panel settings-card">
          <h2>Edit profile</h2>
          <form
            key={user.name + "|" + user.email}
            className="form-stack"
            onSubmit={(event) => save(event, "profile")}
          >
            <label>
              Full name
              <input
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={user.name}
              />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                defaultValue={user.email}
              />
            </label>
            <label>
              Current password for email changes
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                maxLength={72}
              />
            </label>
            {feedback("profile")}
            <button className="primary" disabled={Boolean(busy)}>
              Save profile
            </button>
          </form>
        </section>
        <section className="panel settings-card">
          <h2>Change password</h2>
          <form
            className="form-stack"
            onSubmit={(event) => save(event, "password")}
          >
            <label>
              Current password
              <input
                name="currentPassword"
                type="password"
                required
                maxLength={72}
                autoComplete="current-password"
              />
            </label>
            <label>
              New password
              <input
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm new password
              <input
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            {feedback("password")}
            <button className="primary" disabled={Boolean(busy)}>
              Change password
            </button>
          </form>
        </section>
        <section className="panel settings-card">
          <h2>Appearance</h2>
          <label>
            Theme
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </section>
        <section className="panel settings-card">
          <h2>Your workspace</h2>
          <div className="settings-actions">
            <button
              className="secondary"
              disabled={Boolean(busy)}
              onClick={download}
            >
              <Download size={17} /> Export tasks as CSV
            </button>
            <button className="text-button" onClick={logout}>
              Sign out
            </button>
          </div>
          {feedback("export")}
        </section>
      </div>
    </>
  );
}
