import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SourceSelector } from "./SourceSelector";
import type { Source } from "../api";

describe("SourceSelector", () => {
  const mockSources: Source[] = [
    { id: "src-1", label: "Source One", path: "/path/one", watch: true, reportCount: 5 },
    { id: "src-2", label: "Source Two", path: "/path/two", watch: false, reportCount: 3 },
  ];

  it("renders with 'All Sources' option as default", () => {
    const onChange = vi.fn();
    render(
      <SourceSelector sources={mockSources} selectedId={null} onChange={onChange} />
    );

    const select = screen.getByRole("combobox");
    expect(select).toHaveValue("");

    const allSourcesOption = screen.getByText("All Sources");
    expect(allSourcesOption).toBeInTheDocument();
  });

  it("renders all source options with report counts", () => {
    const onChange = vi.fn();
    render(
      <SourceSelector sources={mockSources} selectedId={null} onChange={onChange} />
    );

    expect(screen.getByText("Source One (5)")).toBeInTheDocument();
    expect(screen.getByText("Source Two (3)")).toBeInTheDocument();
  });

  it("shows selected source as selected", () => {
    const onChange = vi.fn();
    render(
      <SourceSelector sources={mockSources} selectedId="src-1" onChange={onChange} />
    );

    const select = screen.getByRole("combobox");
    expect(select).toHaveValue("src-1");
  });

  it("calls onChange with null when 'All Sources' is selected", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SourceSelector sources={mockSources} selectedId="src-1" onChange={onChange} />
    );

    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "");

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("calls onChange with source id when a source is selected", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SourceSelector sources={mockSources} selectedId={null} onChange={onChange} />
    );

    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "src-2");

    expect(onChange).toHaveBeenCalledWith("src-2");
  });

  it("renders with empty sources list", () => {
    const onChange = vi.fn();
    render(
      <SourceSelector sources={[]} selectedId={null} onChange={onChange} />
    );

    const allSourcesOption = screen.getByText("All Sources");
    expect(allSourcesOption).toBeInTheDocument();

    const select = screen.getByRole("combobox");
    const options = select.querySelectorAll("option");
    expect(options.length).toBe(1); // Only "All Sources" option
  });
});
