import { useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2 } from "lucide-react";
import { api, message } from "./session";
export const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const dayKey = (date = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export const displayDate = (
  date,
  options = { dateStyle: "medium", timeStyle: "short" },
) => new Intl.DateTimeFormat(undefined, options).format(new Date(date));
export const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
export function Logo() {
  return (
    <span className="logo">
      <span>
        <CalendarCheck size={20} />
      </span>
      Daymark<span className="brand-dot">.</span>
    </span>
  );
}
export function Empty({ title = "No tasks here", children }) {
  return (
    <div className="empty">
      <CheckCircle2 size={25} />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
export function useData(url, revision = 0) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(url, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted)
          setResult({ url, revision, data: response.data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ url, revision, error: message(error) });
      });
    return () => controller.abort();
  }, [url, revision]);
  return result?.url === url && result.revision === revision
    ? result
    : { loading: true, previousData: result?.data };
}
export function DataState({ result, children }) {
  if (result.loading)
    return (
      <p role="status" className="state">
        Loading…
      </p>
    );
  if (result.error)
    return (
      <p role="alert" className="error">
        {result.error}
      </p>
    );
  return children(result.data);
}
