import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import AnalyticsPage from "./AnalyticsPage";

vi.mock("../api/client", () => ({ api: { get: vi.fn() } }));

const analytics = {
  summary: { total: 7, open: 3, resolved: 2, duplicates: 1, byStatus: [{ label: "open", count: 3 }] },
  trends: [{ date: "2026-12-27", created: 1, resolved: 0 }],
  distribution: {
    category: [{ label: "UI", count: 4 }],
    severity: [{ label: "major", count: 3 }],
    priority: [{ label: "P1", count: 2 }],
    status: [{ label: "open", count: 3 }]
  },
  workload: {
    developers: [{
      developer: { id: "developer-1", name: "Developer One" },
      activeBugs: 2,
      workloadPoints: 5,
      capacity: 4,
      workloadRatio: 1
    }],
    unassignedActiveBugs: 1
  }
};

beforeEach(() => {
  api.get.mockReset();
  api.get.mockImplementation((path) => {
    const key = path.includes("/summary") ? "summary"
      : path.includes("/trends") ? "trends"
        : path.includes("/distribution") ? "distribution"
          : "workload";
    return Promise.resolve({ data: { data: analytics[key] } });
  });
});

describe("AnalyticsPage", () => {
  it("renders API-derived summary, trends, distribution, and workload", async () => {
    render(<AnalyticsPage />);

    expect(await screen.findByRole("heading", { name: "Analytics" })).toBeInTheDocument();
    expect(screen.getByText("Total bugs")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Developer workload" })).toBeInTheDocument();
    expect(screen.getByText("Unassigned active bugs: 1")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(4);
  });

  it("surfaces API errors instead of showing success-shaped empty charts", async () => {
    api.get.mockRejectedValueOnce({ response: { data: { error: { message: "Analytics unavailable" } } } });

    render(<AnalyticsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Analytics unavailable");
  });
});
