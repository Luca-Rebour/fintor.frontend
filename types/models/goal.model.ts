import { TransactionModel } from "./transaction.model";

export enum GoalReminderFrequency {
  Daily = 1,
  Weekly = 2,
  EveryTwoWeeks = 3,
  Monthly = 4,
  EveryThreeMonths = 5,
  EverySixMonths = 6,
  Yearly = 7,
}

export type GoalModel = {
  id: string;
  accountId?: string;
  title: string;
  description: string;
  targetAmount: number;
  currentAmount: number;
  icon: string;
  targetDate: string;
  accentColor: string;
  accountName: string;
  currencyCode: string;
  reminderFrequency: GoalReminderFrequency | null;
};

export type CreateGoalInputModel = {
  title: string;
  description: string;
  targetAmount: number;
  currentAmount: number;
  icon: string;
  targetDate: string;
  accentColor: string;
  accountId: string;
  exchangeRate: number;
  reminderFrequency?: GoalReminderFrequency | null;
};

export type GoalTransactionsModel = TransactionModel[];

export type UpdateGoalInputModel = Pick<GoalModel, "title" | "description" | "targetAmount" | "reminderFrequency">;
