import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import TaskDialog from "./TaskDialog";
import { api, Providers } from "./session";

const user = {
  id: "1",
  name: "Demo User",
  email: "demo@example.test",
  createdAt: "2026-12-16T00:00:00Z",
};
const task = {
  _id: "507f1f77bcf86cd799439011",
  title: "Review notes",
  description: "Interview outline",
  status: "pending",
  priority: "high",
  category: "Study",
  subtasks: [],
};
const response = (tasks) => ({
  data: { tasks, total: tasks.length, page: 1, categories: ["Study"] },
});
const mount = () =>
  render(
    <MemoryRouter initialEntries={["/tasks/all"]}>
      <Providers>
        <App />
      </Providers>
    </MemoryRouter>,
  );
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("renders tasks and combines the search and priority filter", async () => {
  const get = vi.spyOn(api, "get").mockImplementation(async (url) => {
    if (url === "/auth/me") return { data: { user } };
    const query = new URL(url, "http://localhost").searchParams;
    return response(query.has("q") ? [] : [task]);
  });
  mount();
  await screen.findByRole("button", { name: "Review notes", exact: true });
  fireEvent.change(screen.getByRole("textbox", { name: "Search this view" }), {
    target: { value: "no match" },
  });
  await screen.findByText("No matching tasks");
  fireEvent.click(screen.getByRole("button", { name: "Filters", exact: true }));
  fireEvent.change(screen.getByLabelText("Priority"), {
    target: { value: "high" },
  });
  await waitFor(() =>
    expect(
      get.mock.calls.some(
        ([url]) => url.includes("q=no+match") && url.includes("priority=high"),
      ),
    ).toBe(true),
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await screen.findByRole("button", { name: "Review notes", exact: true });
});

it("completes a task and updates the rendered toggle", async () => {
  let status = "pending";
  vi.spyOn(api, "get").mockImplementation(async (url) =>
    url === "/auth/me" ? { data: { user } } : response([{ ...task, status }]),
  );
  const patch = vi.spyOn(api, "patch").mockImplementation(async () => {
    status = "completed";
  });
  mount();
  fireEvent.click(
    await screen.findByRole("button", { name: "Complete Review notes" }),
  );
  expect(patch).toHaveBeenCalledWith(
    "/tasks/" + task._id + "/complete",
    undefined,
  );
  expect(
    (
      await screen.findByRole("button", { name: "Reopen Review notes" })
    ).getAttribute("aria-pressed"),
  ).toBe("true");
});

it("shows an API error in the task list", async () => {
  vi.spyOn(api, "get").mockImplementation(async (url) => {
    if (url === "/auth/me") return { data: { user } };
    throw {
      response: { status: 503, data: { error: "Database unavailable" } },
    };
  });
  mount();
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Database unavailable",
  );
});

it("validates paired date and time, then creates a task", async () => {
  const show = HTMLDialogElement.prototype.showModal,
    close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  try {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { task } });
    const onSaved = vi.fn();
    render(<TaskDialog mode="new" onClose={vi.fn()} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Review notes" },
    });
    fireEvent.change(screen.getByLabelText("Due date"), {
      target: { value: "2026-12-16" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create task" }));
    expect(screen.getByRole("alert").textContent).toMatch(
      /both a due date and a time/,
    );
    expect(post).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Due time"), {
      target: { value: "17:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create task" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(post).toHaveBeenCalledWith(
      "/tasks",
      expect.objectContaining({
        title: "Review notes",
        dueDate: new Date("2026-12-16T17:00").toISOString(),
      }),
    );
  } finally {
    cleanup();
    HTMLDialogElement.prototype.showModal = show;
    HTMLDialogElement.prototype.close = close;
  }
});

it("shows invalid login credentials and keeps the sign-in form available", async () => {
  vi.spyOn(api, "get").mockRejectedValue({ response: { status: 401 } });
  const post = vi.spyOn(api, "post").mockRejectedValue({
    response: {
      status: 401,
      data: { error: "Email or password is incorrect" },
    },
  });
  mount();
  await screen.findByRole("heading", { name: "Welcome back" });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "demo@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password", { exact: true }), {
    target: { value: "wrong-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in", exact: true }));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Email or password is incorrect",
  );
  expect(post).toHaveBeenCalledWith("/auth/login", {
    email: "demo@example.test",
    password: "wrong-password",
  });
});
