import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import { SettingsView } from "./SettingsView";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("SettingsView integration", () => {
  let tmpDir: string;
  let testPath: string;
  let sources: any[] = [];

  beforeAll(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "settings-test-"));
    testPath = join(tmpDir, "reports");
    mkdirSync(testPath);
  });

  afterAll(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    sources = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, options?: any) => {
      if (url.endsWith("/api/sources")) {
        if (options?.method === "POST") {
          const body = JSON.parse(options.body);
          const newSource = {
            id: String(sources.length + 1),
            label: body.label,
            path: body.path,
            watch: body.watch ?? false,
            reportCount: 0,
          };
          sources.push(newSource);
          return new Response(JSON.stringify({ source: newSource }), { status: 201 });
        }
        return new Response(JSON.stringify({ sources }), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    }));
  });

  it("adds a source through the UI", async () => {
    const user = userEvent.setup();
    render(
      <BrowserRouter>
        <SettingsView />
      </BrowserRouter>
    );

    // Wait for the initial loading to complete and settings page to render
    await waitFor(() => {
      expect(screen.getByText("Settings")).toBeInTheDocument();
    });

    // Should show "no sources" message initially
    expect(screen.getByText(/No sources configured/i)).toBeInTheDocument();

    const addButton = screen.getByText("Add Source");
    await user.click(addButton);

    // Find inputs by placeholder text
    const labelInput = screen.getByPlaceholderText(/Work Reports/i);
    const pathInput = screen.getByPlaceholderText(/absolute\/path/i);

    await user.type(labelInput, "Test Source");
    await user.type(pathInput, testPath);

    const saveButton = screen.getByText("Save");
    await user.click(saveButton);

    // Wait for the new source to appear in the list
    await waitFor(() => {
      expect(screen.getByText("Test Source")).toBeInTheDocument();
      expect(screen.getByText(testPath)).toBeInTheDocument();
    });
  });
});
