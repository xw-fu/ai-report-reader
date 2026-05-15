import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LeftNav } from "./LeftNav";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LeftNav reports={[]} pinnedCount={0} lastFetchedAt={null} collapsed={false} />
    </MemoryRouter>,
  );
}

describe("LeftNav", () => {
  it("marks the All reports link active on /all", () => {
    renderAt("/all");
    const link = screen.getByRole("link", { name: /All reports/i });
    expect(link.className).toMatch(/text-accent/);
  });

  it("marks the Home link active on /", () => {
    renderAt("/");
    const link = screen.getByRole("link", { name: /Home/i });
    expect(link.className).toMatch(/text-accent/);
  });
});
