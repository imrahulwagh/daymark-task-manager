import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || "/api",
  withCredentials: true,
  headers: { "X-Daymark-Request": "1" },
});
export const message = (error) =>
  error.response?.data?.error || "Could not reach Daymark. Please try again.";
const Auth = createContext(null);
const Theme = createContext(null);
export const useAuth = () => useContext(Auth);
export const useTheme = () => useContext(Theme);
export function Providers({ children }) {
  const [user, updateUser] = useState(null);
  const account = useRef(null);
  const setUser = useCallback((next) => {
    account.current = next?.id ?? null;
    updateUser(next);
  }, []);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [theme, setTheme] = useState(() =>
    localStorage.getItem("daymark-theme") === "dark" ? "dark" : "light",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("daymark-theme", theme);
  }, [theme]);
  useEffect(() => {
    const controller = new AbortController();
    const requestInterceptor = api.interceptors.request.use(
      (config) => {
        if (
          account.current &&
          !["/auth/me", "/auth/login", "/auth/register"].includes(config.url)
        )
          config.headers.set("X-Daymark-Account", account.current);
        return config;
      },
      undefined,
      { synchronous: true },
    );
    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (
          error.response?.status === 401 &&
          error.config?.headers?.get("X-Daymark-Account") === account.current &&
          account.current !== null
        ) {
          setUser(null);
          setSessionError(
            error.response.data?.error ||
              "Your session ended. Sign in to continue.",
          );
        }
        return Promise.reject(error);
      },
    );
    api
      .get("/auth/me", { signal: controller.signal })
      .then((r) => {
        if (!controller.signal.aborted) setUser(r.data.user);
      })
      .catch((error) => {
        if (!axios.isCancel(error) && error.response?.status !== 401)
          setSessionError(message(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      api.interceptors.request.eject(requestInterceptor);
      api.interceptors.response.eject(interceptor);
    };
  }, [setUser]);
  async function signIn(path, data) {
    const response = await api.post("/auth/" + path, data);
    setSessionError("");
    setUser(response.data.user);
  }
  async function logout() {
    await api.post("/auth/logout");
    setUser(null);
  }
  return (
    <Theme.Provider value={{ theme, setTheme }}>
      <Auth.Provider
        value={{ user, setUser, loading, sessionError, signIn, logout }}
      >
        {children}
      </Auth.Provider>
    </Theme.Provider>
  );
}
