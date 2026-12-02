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

export async function getGoalsData(): Promise<GoalApi[]> {
  try {
    const goalDtos = await apiGet<GetGoalsResponseDTO>("/goals");
    return goalDtos.map(mapGoalDtoToModel);
  } catch {
    return [];
  }
}

export async function createGoal(payload: CreateGoalDTO): Promise<GoalApi> {
  const requestDto = mapCreateGoalInputModelToRequestDto(payload);
  const response = await apiPost<CreateGoalResponseDTO>("/goals", requestDto);
  return mapGoalDtoToModel(response);
}

export async function getGoal(goalId: string): Promise<GoalApi> {
  return mapGoalDtoToModel(await apiGet<GetGoalDTO>(`/goals/${encodeURIComponent(goalId)}`));
}

export async function updateGoal(goalId: string, changes: UpdateGoalInputModel): Promise<GoalApi> {
  return mapGoalDtoToModel(await apiPut<GetGoalDTO>(`/goals/${encodeURIComponent(goalId)}`, changes));
}

export async function deleteGoal(goalId: string): Promise<void> {
  await apiDelete(`/goals/${encodeURIComponent(goalId)}`);
}

export async function getGoalTransactionsData(goalId: string): Promise<TransactionDTO[]> {
  const normalizedGoalId = goalId.trim();

  if (!normalizedGoalId) {
    return [];
  }

  const rawTransactions = await apiGet<GetGoalTransactionsResponseDTO>(`/goals/${encodeURIComponent(normalizedGoalId)}/transactions`);
  return rawTransactions.map(mapGoalTransactionDtoToModel);
}
