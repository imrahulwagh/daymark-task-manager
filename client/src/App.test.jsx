import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { api, Providers } from "./session";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const mount = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Providers>
        <App />
      </Providers>
    </MemoryRouter>,
  );
it("redirects a visitor away from protected routes and toggles password visibility", async () => {
  vi.spyOn(api, "get").mockRejectedValue({ response: { status: 401 } });
  mount("/settings");
  await screen.findByRole("heading", { name: "Welcome back" });
  const field = screen.getByLabelText("Password");
  expect(field.type).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(field.type).toBe("text");
});
it("validates password confirmation before registering", async () => {
  vi.spyOn(api, "get").mockRejectedValue({ response: { status: 401 } });
  const post = vi.spyOn(api, "post");
  mount("/register");
  await screen.findByRole("heading", { name: "Create your account" });
  fireEvent.change(screen.getByLabelText("Full name"), {
    target: { value: "Demo User" },
  });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "demo@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password", { exact: true }), {
    target: { value: "valid-test-password" },
  });
  fireEvent.change(screen.getByLabelText("Confirm password"), {
    target: { value: "different-test-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /Passwords must match/,
  );
  expect(post).not.toHaveBeenCalled();
});
it("restores a cookie session and persists its theme preference", async () => {
  vi.spyOn(api, "get").mockResolvedValue({
    data: {
      user: {
        id: "1",
        name: "Demo User",
        email: "demo@example.test",
        createdAt: "2026-12-16T00:00:00Z",
      },
    },
  });
  mount("/settings");
  await screen.findByRole("heading", { name: "Settings" });
  fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("daymark-theme")).toBe("dark");
});
