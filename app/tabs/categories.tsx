import { useAppTheme } from "../../components/shared/app-theme";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { AppRefreshControl } from "../../components/shared/AppRefreshControl";
import { BottomActionMenu } from "../../components/shared/BottomActionMenu";
import { AppIcon } from "../../components/shared/AppIcon";
import { showErrorToast, showSuccessToast } from "../../components/shared/toast";
import { CreateCategoryModal } from "../../components/transactions/CreateCategoryModal";
import { resolveApiErrorMessage } from "../../i18n/resolve-api-error-message";
import {
  createCategory,
  deleteCategoryById,
  getCategories,
} from "../../services/categories.service";
import { getAuthUserSnapshot, subscribeToAuthUser } from "../../services/auth.service";
import {
  CategoryModel,
  CreateCategoryInputModel as CreateCategoryDTO,
} from "../../types/models/category.model";
import { AuthUserModel as User } from "../../types/models/auth.model";

function isProtectedCategory(categoryLabel: string): boolean {
  return categoryLabel.trim().toLowerCase() === "general";
}

function isGeneralCategory(categoryLabel: string): boolean {
  return categoryLabel.trim().toLowerCase() === "general";
}

function getUserBaseCurrencyCode(user: User | null): string {
  const rawCode =
    (user as unknown as { baseCurrencyCode?: string; BaseCurrencyCode?: string })?.baseCurrencyCode ??
    (user as unknown as { baseCurrencyCode?: string; BaseCurrencyCode?: string })?.BaseCurrencyCode;

  if (typeof rawCode === "string" && rawCode.trim()) {
    return rawCode.trim().toUpperCase();
  }

  return "USD";
}

function formatCurrencyAmount(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currencyCode} ${amount.toFixed(2)}`;
  }
}

export default function CategoriesScreen() {
  const { colors: themeColors } = useAppTheme();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [categories, setCategories] = useState<CategoryModel[]>([]);
  const [isCreateCategoryModalVisible, setIsCreateCategoryModalVisible] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(getAuthUserSnapshot());

  const [categoryToDelete, setCategoryToDelete] = useState<CategoryModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deletionInProgress = useRef(false);

  const baseCurrencyCode = getUserBaseCurrencyCode(authUser);

  useEffect(() => {
    const unsubscribeAuth = subscribeToAuthUser((user) => {
      setAuthUser(user);
    });

    return () => {
      unsubscribeAuth();
    };
  }, []);

  async function loadCategories(showLoader = true) {
    try {
      if (showLoader) {
        setIsLoading(true);
      }

      setError("");
      const categoriesResponse = await getCategories();

      setCategories(categoriesResponse);
    } catch (loadError) {
      const message = resolveApiErrorMessage(loadError, t, "categories.errors.failedToLoad");
      setError(message);
    } finally {
      if (showLoader) {
        setIsLoading(false);
      }
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  const categoriesWithTotals = useMemo(
    () =>
      [...categories].sort((left, right) => {
        const isLeftGeneral = isGeneralCategory(left.label);
        const isRightGeneral = isGeneralCategory(right.label);

        if (isLeftGeneral && !isRightGeneral) {
          return -1;
        }

        if (!isLeftGeneral && isRightGeneral) {
          return 1;
        }

        return right.totalSpent - left.totalSpent;
      }),
    [categories],
  );

  async function handleRefresh() {
    setIsRefreshing(true);
    await loadCategories(false);
    setIsRefreshing(false);
  }

  async function handleCreateCategory(payload: CreateCategoryDTO) {
    try {
      await createCategory(payload);
      showSuccessToast(
        t("transactions.success.categoryCreatedTitle"),
        t("transactions.success.categoryCreatedMessage", { name: payload.name }),
      );
      await loadCategories(false);
    } catch (createError) {
      const message = resolveApiErrorMessage(createError, t, "transactions.errors.createCategoryFailed");
      showErrorToast(t("transactions.errors.genericTitle"), message);
      throw createError;
    }
  }

  function handleRequestDeleteCategory(category: CategoryModel) {
    if (deletionInProgress.current || isProtectedCategory(category.label)) return;
    setDeleteError("");
    setCategoryToDelete(category);
  }

  function closeDeleteConfirmation() {
    if (!deletionInProgress.current) setCategoryToDelete(null);
  }

  async function handleConfirmDeleteCategory() {
    if (!categoryToDelete || deletionInProgress.current) return;
    deletionInProgress.current = true;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteCategoryById(categoryToDelete.id);
      setCategories((previous) => previous.filter((category) => category.id !== categoryToDelete.id));
      setCategoryToDelete(null);
      showSuccessToast(t("categories.success.categoryDeletedTitle"), t("categories.success.categoryDeletedMessage"));
      await loadCategories(false);
    } catch (deleteError) {
      setDeleteError(resolveApiErrorMessage(deleteError, t, "categories.errors.deleteFailed"));
    } finally {
      deletionInProgress.current = false;
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-app-bgPrimary">
        <ActivityIndicator color={themeColors.actionPrimary} size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-app-bgPrimary px-6">
        <Text className="text-center text-sm text-app-textSecondary">{error}</Text>
        <Pressable
          className="mt-4 rounded-xl bg-app-actionFill px-4 py-3"
          onPress={() => loadCategories()}
        >
          <Text className="font-semibold text-white">{t("common.retry")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-app-bgPrimary">
      <View className="border-b border-app-border px-5 pb-4 pt-6">
        <Text className="text-2xl font-bold text-app-textPrimary">{t("categories.title")}</Text>
        <Text className="mt-1 text-sm text-app-textSecondary">{t("categories.subtitle")}</Text>

        <Pressable
          onPress={() => setIsCreateCategoryModalVisible(true)}
          className="mt-4 flex-row items-center justify-center rounded-2xl bg-app-actionFill px-4 py-3"
        >
          <AppIcon name="Plus" color="#FFFFFF" size={18} />
          <Text className="ml-2 text-base font-bold text-white">{t("categories.actions.create")}</Text>
        </Pressable>
      </View>

      <FlatList
        data={categoriesWithTotals}
        keyExtractor={(item) => item.id}
        alwaysBounceVertical
        refreshControl={<AppRefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 40, flexGrow: 1 }}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center rounded-2xl border border-app-border bg-app-bgSecondary p-6">
            <Text className="text-center text-sm text-app-textSecondary">{t("categories.empty")}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View className="mb-3 flex-row items-center rounded-2xl border border-app-border bg-app-bgSecondary p-4">
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: `${item.color}22` }}
            >
              <AppIcon name={item.icon} color={item.color || themeColors.actionPrimary} size={18} />
            </View>

            <View className="ml-3 flex-1">
              <Text className="text-base font-semibold text-app-textPrimary">{item.label}</Text>
              <Text className="mt-1 text-xs text-app-textSecondary">
                {t("categories.spent", {
                  amount: formatCurrencyAmount(item.totalSpent, baseCurrencyCode),
                })}
              </Text>
            </View>

            {!isProtectedCategory(item.label) ? (
              <Pressable
                onPress={() => handleRequestDeleteCategory(item)}
                className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2"
              >
                <Text className="text-xs font-semibold text-red-400">{t("categories.actions.delete")}</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      />

      {categoryToDelete ? (
        <BottomActionMenu visible title={t("categories.delete.title")} dismissible={!isDeleting} onClose={closeDeleteConfirmation}>
          <View className="gap-4 px-5 py-4">
            <Text className="text-sm text-app-textPrimary">{t("categories.delete.message", { name: categoryToDelete.label })}</Text>
            {deleteError ? <Text accessibilityRole="alert" className="text-sm text-app-danger">{deleteError}</Text> : null}
            <View className="flex-row gap-2">
              <Pressable accessibilityRole="button" disabled={isDeleting} onPress={closeDeleteConfirmation}
                className="min-h-11 flex-1 items-center justify-center rounded-xl border border-app-border px-3 py-2">
                <Text className="font-semibold text-app-textPrimary">{t("common.cancel")}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
                disabled={isDeleting} onPress={handleConfirmDeleteCategory}
                className="min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-app-dangerFill px-3 py-2 disabled:opacity-50">
                {isDeleting ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
                <Text className="font-semibold text-white">{t("categories.delete.confirm")}</Text>
              </Pressable>
            </View>
          </View>
        </BottomActionMenu>
      ) : null}

      <CreateCategoryModal
        visible={isCreateCategoryModalVisible}
        onClose={() => setIsCreateCategoryModalVisible(false)}
        onCreateCategory={handleCreateCategory}
      />
    </View>
  );
}
