import {
  CreateGoalInputModel as CreateGoalDTO,
  GoalModel as GoalApi,
  UpdateGoalInputModel,
} from "../types/models/goal.model";
import { TransactionModel as TransactionDTO } from "../types/models/transaction.model";
import {
  CreateGoalResponseDTO,
  GetGoalDTO,
  GetGoalTransactionsResponseDTO,
  GetGoalsResponseDTO,
} from "../types/api/goal";
import {
  mapCreateGoalInputModelToRequestDto,
  mapGoalDtoToModel,
  mapGoalTransactionDtoToModel,
} from "../mappers/goal.mapper";
import { apiDelete, apiGet, apiPost, apiPut } from "./api.client";
import { subscribeToAuthUser } from "./auth.service";

const GOALS_CACHE_TTL = 5 * 60 * 1000;
let goalsCache: GoalApi[] | null = null;
let expiresAt = 0;
let generation = 0;
let pendingRequest: Promise<GoalApi[]> | null = null;
let userId: string | null = null;

export function getGoalsSnapshot(): GoalApi[] | null {
  return goalsCache;
}

export function invalidateGoalsCache(): void {
  expiresAt = 0;
  generation++;
  pendingRequest = null;
}

subscribeToAuthUser((user) => {
  const nextUserId = user?.id ?? null;
  if (nextUserId !== userId) {
    userId = nextUserId;
    goalsCache = null;
    invalidateGoalsCache();
  }
});

export async function getGoalsData(forceRefresh = false): Promise<GoalApi[]> {
  if (forceRefresh) invalidateGoalsCache();
  if (goalsCache !== null && Date.now() < expiresAt) return goalsCache;
  if (pendingRequest) return pendingRequest;

  const requestGeneration = generation;
  const request = apiGet<GetGoalsResponseDTO>("/goals").then((dtos) => {
    const goals = dtos.map(mapGoalDtoToModel);
    if (requestGeneration === generation) {
      goalsCache = goals;
      expiresAt = Date.now() + GOALS_CACHE_TTL;
    }
    return goals;
  });
  pendingRequest = request;
  try {
    return await request;
  } finally {
    if (pendingRequest === request) pendingRequest = null;
  }
}

export async function createGoal(payload: CreateGoalDTO): Promise<GoalApi> {
  const requestDto = mapCreateGoalInputModelToRequestDto(payload);
  const response = await apiPost<CreateGoalResponseDTO>("/goals", requestDto);
  invalidateGoalsCache();
  const created = mapGoalDtoToModel(response);
  if (goalsCache !== null) goalsCache = [created, ...goalsCache];
  return created;
}

export async function getGoal(goalId: string): Promise<GoalApi> {
  return mapGoalDtoToModel(await apiGet<GetGoalDTO>(`/goals/${encodeURIComponent(goalId)}`));
}

export async function updateGoal(goalId: string, changes: UpdateGoalInputModel): Promise<GoalApi> {
  const response = await apiPut<GetGoalDTO>(`/goals/${encodeURIComponent(goalId)}`, changes);
  invalidateGoalsCache();
  const updated = mapGoalDtoToModel(response);
  if (goalsCache !== null) goalsCache = goalsCache.map((goal) => goal.id === goalId ? updated : goal);
  return updated;
}

export async function deleteGoal(goalId: string): Promise<void> {
  await apiDelete(`/goals/${encodeURIComponent(goalId)}`);
  invalidateGoalsCache();
  if (goalsCache !== null) goalsCache = goalsCache.filter((goal) => goal.id !== goalId);
}

export async function getGoalTransactionsData(goalId: string): Promise<TransactionDTO[]> {
  const normalizedGoalId = goalId.trim();

  if (!normalizedGoalId) {
    return [];
  }

  const rawTransactions = await apiGet<GetGoalTransactionsResponseDTO>(`/goals/${encodeURIComponent(normalizedGoalId)}/transactions`);
  return rawTransactions.map(mapGoalTransactionDtoToModel);
}
