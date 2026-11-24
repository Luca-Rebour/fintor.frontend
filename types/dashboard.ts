export type CashFlowMetric = {
  id: string;
  label: string;
  amount: string;
  trend: "up" | "down";
};

export type GoalProgress = {
  title: string;
  current: number;
  target: number;
  progressPercent: number;
};
