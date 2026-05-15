import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./Badge";

describe("Badge", () => {
  it("renders the html variant with html token classes", () => {
    render(<Badge type="html" />);
    const el = screen.getByText("HTML");
    expect(el.className).toMatch(/bg-html-bg/);
    expect(el.className).toMatch(/text-html-fg/);
  });

  it("renders the md variant with md token classes", () => {
    render(<Badge type="md" />);
    const el = screen.getByText("MD");
    expect(el.className).toMatch(/bg-md-bg/);
    expect(el.className).toMatch(/text-md-fg/);
  });
});
