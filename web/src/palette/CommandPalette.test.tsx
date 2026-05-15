import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CommandPalette } from "./CommandPalette";
import type { Report } from "../api";

const reports: Report[] = [
  { id: "a", relPath: "weekly/q3-revenue.html", title: "Q3 Revenue", type: "html", folder: "weekly", mtime: 0, sizeBytes: 0 },
  { id: "b", relPath: "customers/feedback.md", title: "Customer Feedback", type: "md", folder: "customers", mtime: 0, sizeBytes: 0 },
  { id: "c", relPath: "ops/pipeline.html", title: "Pipeline Health", type: "html", folder: "ops", mtime: 0, sizeBytes: 0 },
];

function renderOpen(onSelect = vi.fn(), onClose = vi.fn()) {
  return {
    onSelect, onClose,
    ...render(
      <MemoryRouter>
        <CommandPalette open={true} reports={reports} onSelect={onSelect} onClose={onClose} />
      </MemoryRouter>,
    ),
  };
}

describe("CommandPalette", () => {
  it("renders all reports when query is empty", () => {
    renderOpen();
    expect(screen.getByText("Q3 Revenue")).toBeInTheDocument();
    expect(screen.getByText("Customer Feedback")).toBeInTheDocument();
    expect(screen.getByText("Pipeline Health")).toBeInTheDocument();
  });

  it("filters by fuzzy match", async () => {
    const user = userEvent.setup();
    renderOpen();
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
    await user.type(screen.getByRole("textbox"), "rev");
    expect(screen.getByText("Q3 Revenue")).toBeInTheDocument();
    expect(screen.queryByText("Pipeline Health")).not.toBeInTheDocument();
  });

  it("calls onSelect with the highlighted report when Enter is pressed", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderOpen();
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
    await user.type(screen.getByRole("textbox"), "feed");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(reports[1]);
  });

  it("calls onClose when Esc is pressed", async () => {
    const user = userEvent.setup();
    const { onClose } = renderOpen();
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("moves selection with arrow keys", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderOpen();
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(reports[1]);
  });
});
