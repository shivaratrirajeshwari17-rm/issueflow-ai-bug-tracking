export const ACTIVE_BUG_STATUSES = [
  "open",
  "triaged",
  "assigned",
  "in_progress",
  "in_review",
  "reopened"
];

const PRIORITY_POINTS = { P0: 4, P1: 3, P2: 2, P3: 1 };

export function workloadPointsForPriority(priority) {
  return PRIORITY_POINTS[priority] || PRIORITY_POINTS.P2;
}
