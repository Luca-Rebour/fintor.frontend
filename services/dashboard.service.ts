import { getOverviewDataset } from "./reports.service";

// The API exposes the financial summary at /reports/overview.
// Let failures reach the UI instead of replacing them with sample finances.
export async function getDashboardData() {
  return getOverviewDataset();
}
