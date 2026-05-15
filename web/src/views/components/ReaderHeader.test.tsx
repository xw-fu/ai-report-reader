import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ReaderHeader } from "./ReaderHeader";
import type { Report } from "../../api";

const sample: Report = {
  id: "abc",
  relPath: "weekly/q3.html",
  title: "Q3 Revenue",
  type: "html",
  folder: "weekly",
  mtime: Date.now(),
  sizeBytes: 100,
};

beforeEach(() => {
  localStorage.clear();
  // Reset navigator.clipboard before each test to allow userEvent.setup() to configure it
  delete (navigator as any).clipboard;
});

describe("ReaderHeader", () => {
  it("renders the title and path", () => {
    render(
      <MemoryRouter>
        <ReaderHeader report={sample} mode="browse" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Q3 Revenue")).toBeInTheDocument();
    expect(screen.getByText("weekly/q3.html")).toBeInTheDocument();
  });

  it("toggles pin state on click", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ReaderHeader report={sample} mode="browse" />
      </MemoryRouter>,
    );
    const pin = screen.getByRole("button", { name: /pin/i });
    expect(pin).toHaveAttribute("aria-pressed", "false");
    await user.click(pin);
    expect(pin).toHaveAttribute("aria-pressed", "true");
  });

  it("calls onCopyPath via the clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <ReaderHeader report={sample} mode="browse" />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: /copy path/i }));
    expect(writeText).toHaveBeenCalledWith("weekly/q3.html");
  });
});
