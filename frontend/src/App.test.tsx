// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";

// UI smoke tests: every page renders, "Load example" fills the form and
// results appear, values survive a remount (saved in localStorage) and the
// unit switch keeps separate inputs per unit system.

function go(hash: string) {
  window.location.hash = hash;
}

function loadExample() {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getAllByRole("button", { name: "Load example" })[0]);
}

beforeEach(() => {
  localStorage.clear();
  // Most checks below read English labels; the Spanish default has its own test
  localStorage.setItem("rotodynamics:lang", "en");
  go("#/");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("App", () => {
  it("redirects to the vibration page and computes from the example", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Vibration Vector Conversion");
    expect(screen.queryAllByText("From displacement")).toHaveLength(0);
    loadExample();
    // Hz example: 2 mils pp @ 45° at 60 Hz -> 0.377 IPS pk
    expect(screen.getAllByText("From displacement").length).toBeGreaterThan(0);
    expect(screen.getAllByText("0.3770").length).toBeGreaterThan(0);
  });

  it("flags invalid inputs", () => {
    render(<App />);
    const freq = screen.getAllByLabelText("Frequency")[0];
    fireEvent.change(freq, { target: { value: "-5" } });
    expect(screen.getAllByText("Must be > 0").length).toBe(1);
  });

  it("keeps inputs after a remount and separately per unit system", () => {
    const { unmount } = render(<App />);
    const freq = () => screen.getAllByLabelText("Frequency")[0] as HTMLInputElement;
    fireEvent.change(freq(), { target: { value: "50" } });
    unmount();
    render(<App />);
    expect(freq().value).toBe("50");
    fireEvent.click(screen.getByRole("button", { name: /Unit system/ }));
    expect(freq().value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: /Unit system/ }));
    expect(freq().value).toBe("50");
  });

  it("solves 1, 2 and 3 plane examples and splits a weight", () => {
    go("#/balancing");
    render(<App />);
    expect(screen.getByText(/Results appear when every field/)).toBeTruthy();
    loadExample();
    expect(screen.getByText("Unbalance (U)")).toBeTruthy();
    expect(screen.getByText("If the trial weight stays installed")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "2-Plane" }));
    loadExample();
    expect(screen.getByText("Unbalance U2")).toBeTruthy();
    expect(screen.getByText(/Condition index:/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "3-Plane" }));
    loadExample();
    expect(screen.getByText("Unbalance U3")).toBeTruthy();
    expect(screen.getByText("S33")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Split Weight" }));
    loadExample();
    // 12.5 g @ 100° with 12 holes -> holes 4 (90°) and 5 (120°)
    expect(screen.getByText("Hole 4")).toBeTruthy();
    expect(screen.getByText("Hole 5")).toBeTruthy();
  });

  it("warns when a calibration weight is zero", () => {
    go("#/balancing");
    render(<App />);
    const mag = screen.getByLabelText("Cal Weight (W) magnitude");
    fireEvent.change(mag, { target: { value: "0" } });
    expect(screen.getByText(/Weight must be non-zero/)).toBeTruthy();
  });

  it("shows coupling results with defaults in both unit systems", () => {
    go("#/coupling");
    render(<App />);
    expect(screen.getByText("Hub/Bore Ratio")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Unit system/ }));
    // Metric defaults load (not the English modulus)
    const e = screen.getByLabelText("Modulus (E)") as HTMLInputElement;
    expect(e.value).toBe("203400000000");
    expect(screen.getAllByText("MPa").length).toBe(1);

    fireEvent.click(screen.getByRole("tab", { name: "Thrust Loading" }));
    expect((screen.getByLabelText("Bearing OD") as HTMLInputElement).value).toBe("203.2");
    expect(screen.getByText("Jack Pressure")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Draw" }));
    const results = screen.getByRole("heading", { name: "Results" }).closest("section")!;
    expect(within(results).getAllByText("mils").length).toBe(2);
  });

  it("rejects an inner diameter larger than the outer diameter", () => {
    go("#/coupling");
    render(<App />);
    fireEvent.change(screen.getByLabelText("Inner Diameter"), { target: { value: "10" } });
    expect(screen.getAllByText(/Inner diameter must be smaller/).length).toBeGreaterThan(0);
    expect(screen.queryByText("Hub/Bore Ratio")).toBeNull();
  });

  it("starts in Spanish and switches to English", () => {
    localStorage.removeItem("rotodynamics:lang");
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Conversión de vectores de vibración");
    fireEvent.click(screen.getByRole("button", { name: /Idioma/ }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Vibration Vector Conversion");
  });

  it("converts with RMS velocity and lead phase", () => {
    render(<App />);
    const selects = screen.getAllByRole("combobox");
    // Velocity detection -> RMS
    fireEvent.change(selects[1], { target: { value: "rms" } });
    loadExample();
    // 2 mils p-p at 60 Hz -> 0.377 IPS pk -> 0.2666 IPS rms
    expect(screen.getAllByText("0.2666").length).toBeGreaterThan(0);
    expect(screen.getAllByText("IPS rms").length).toBeGreaterThan(0);
  });

  it("solves the N-plane x M-point example and checks the tolerance", () => {
    go("#/balancing");
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "N planes × M points" }));
    loadExample();
    expect(screen.getByText("Add at plane 1")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Unbalance and tolerance" })).toBeTruthy();
    expect(screen.getAllByText(/pass|fail/).length).toBeGreaterThan(0);
    // Verification run adds the trim correction once every reading is in
    fireEvent.click(screen.getByLabelText(/Verification run/));
    expect(screen.getByText(/missing a reading/)).toBeTruthy();
    // One-shot: copy the coefficients, then only the initial readings are needed
    fireEvent.click(screen.getByLabelText(/Verification run/));
    fireEvent.click(screen.getByRole("button", { name: /one-shot balancing/ }));
    expect(screen.getByText(/Coefficients copied/)).toBeTruthy();
    expect(screen.queryByText("Add at plane 1")).toBeNull();
  });

  it("sizes a trial weight and saves and reloads a job", () => {
    go("#/balancing");
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Tolerance & trial weight" }));
    loadExample();
    expect(screen.getByText("Suggested trial weight")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "1-Plane" }));
    loadExample();
    fireEvent.change(screen.getByLabelText("Equipment / tag"), { target: { value: "K-101" } });
    fireEvent.click(screen.getByRole("button", { name: "Save job" }));
    expect(screen.getByText("K-101")).toBeTruthy();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("Unbalance (U)")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    expect(screen.getByText("Unbalance (U)")).toBeTruthy();
  });
});
