import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

const sampleReports = [
  { id: "a", relPath: "weekly/q3.html", title: "Q3 Revenue", type: "html", folder: "weekly", mtime: Date.now(), sizeBytes: 1 },
  { id: "b", relPath: "customers/fb.md", title: "Customer Feedback", type: "md", folder: "customers", mtime: Date.now(), sizeBytes: 1 },
];

beforeEach(() => {
  localStorage.clear();
  window.history.pushState({}, "", "/");
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/api/reports")) {
      return new Response(JSON.stringify(sampleReports), { status: 200 });
    }
    return new Response("# hello\n", { status: 200 });
  }));
});

describe("App routing", () => {
  it("navigates Home → All → Focus → Esc back", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Home loaded
    await screen.findByText(/Welcome back/i);

    // Click "All reports" in nav
    await user.click(screen.getByRole("link", { name: /All reports/i }));
    await screen.findByText("Q3 Revenue");

    // Click the row → enters Browse with /:id
    await user.click(screen.getByText("Q3 Revenue"));
    expect(window.location.pathname).toMatch(/^\/all\/a$/);

    // Press ⌘\ to enter Focus
    await user.keyboard("{Meta>}\\{/Meta}");
    expect(window.location.pathname).toBe("/r/a");

    // Esc returns to Browse
    await user.keyboard("{Escape}");
    expect(window.location.pathname).toMatch(/^\/all/);
  });

  it("clicking a second report from the list replaces the selected id, not appends", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("link", { name: /All reports/i }));
    await user.click(await screen.findByText("Q3 Revenue"));
    expect(window.location.pathname).toBe("/all/a");

    await user.click(screen.getByText("Customer Feedback"));
    expect(window.location.pathname).toBe("/all/b");
  });
});
