import * as React from "react";
import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider, ThemeScript, useTheme } from "../src/index.js";

function Probe() {
  const { theme, setTheme } = useTheme();
  return <button onClick={() => setTheme("dark")}>{theme}</button>;
}
describe("ThemeProvider", () => {
  it("sets data-theme and data-brand on <html> and remembers the choice", async () => {
    localStorage.clear();
    render(<ThemeProvider brand="acme"><Probe /></ThemeProvider>);
    expect(document.documentElement.getAttribute("data-theme")).toBe("system");
    expect(document.documentElement.getAttribute("data-brand")).toBe("acme");
    await act(async () => screen.getByRole("button").click());
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("seed-theme")).toBe("dark");
  });
  it("ThemeScript sets the theme before React runs", () => {
    const { container } = render(<ThemeScript defaultTheme="dark" />);
    expect(container.querySelector("script")!.innerHTML).toContain('localStorage.getItem("seed-theme")');
  });
});

describe("ThemeProvider recipes", () => {
  const attr = () => document.documentElement.getAttribute("data-seed-recipes");
  it("keeps a server-rendered data-seed-recipes when the prop is left out", () => {
    document.documentElement.setAttribute("data-seed-recipes", "button:tactile");
    const r = render(<ThemeProvider><span /></ThemeProvider>);
    expect(attr()).toBe("button:tactile");
    r.unmount();
    expect(attr()).toBe("button:tactile");
    document.documentElement.removeAttribute("data-seed-recipes");
  });
  it("sets the prop's recipes, follows changes and puts back what was there on unmount", () => {
    document.documentElement.setAttribute("data-seed-recipes", "card:raised");
    const r = render(<ThemeProvider recipes="input:filled"><span /></ThemeProvider>);
    expect(attr()).toBe("input:filled");
    r.rerender(<ThemeProvider recipes="tabs:pill"><span /></ThemeProvider>);
    expect(attr()).toBe("tabs:pill");
    r.rerender(<ThemeProvider recipes={null}><span /></ThemeProvider>);
    expect(attr()).toBeNull();
    r.unmount();
    expect(attr()).toBe("card:raised");
    document.documentElement.removeAttribute("data-seed-recipes");
  });
});
