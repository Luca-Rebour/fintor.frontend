export const APP_THEME_COLORS = {
  bgPrimary: "#EDF1F7",
  bgSecondary: "#FFFFFF",
  surface: "#E4EBF5",
  border: "#CDD8E8",
  textPrimary: "#172B45",
  textSecondary: "#465A74",
  textMuted: "#5A6B82",
  accentPurple: "#5845A5",
  accentBlue: "#244FBA",
  accentCyan: "#00756E",
  accentOrange: "#A35220",
  accentPink: "#A02E63",
  success: "#007260",
  danger: "#AD333F",
  dangerDark: "#852534",
} as const;

export const APP_GRADIENTS = {
  surfaceDark: [APP_THEME_COLORS.bgPrimary, APP_THEME_COLORS.bgSecondary] as const,
  surfaceViolet: [APP_THEME_COLORS.bgSecondary, APP_THEME_COLORS.surface] as const,
  actionPrimary: [APP_THEME_COLORS.accentBlue, "#1D3F94"] as const,
  actionSecondary: [APP_THEME_COLORS.accentBlue, "#1D3F94"] as const,
  foreground: [APP_THEME_COLORS.textPrimary, APP_THEME_COLORS.textSecondary] as const,
  actionNeutral: [APP_THEME_COLORS.textMuted, APP_THEME_COLORS.textMuted] as const,
};

export const APP_COLORS = {
  surfacePrimary: APP_THEME_COLORS.bgPrimary,
  surfaceCard: APP_THEME_COLORS.bgSecondary,
  surfaceElevated: APP_THEME_COLORS.surface,
  textPrimary: APP_THEME_COLORS.textPrimary,
  textSecondary: APP_THEME_COLORS.textSecondary,
  textMuted: APP_THEME_COLORS.textMuted,
  border: APP_THEME_COLORS.border,
  actionPrimary: APP_THEME_COLORS.accentBlue,
  actionFill: APP_THEME_COLORS.accentBlue,
  actionSecondary: APP_THEME_COLORS.accentPurple,
  actionNeutral: APP_THEME_COLORS.surface,
  onAction: "#FFFFFF",
  statement: "#162B46",
  statementMuted: "#CCDAEE",
  success: APP_THEME_COLORS.success,
  danger: APP_THEME_COLORS.danger,
  dangerDark: APP_THEME_COLORS.dangerDark,
};

export const DARK_THEME_COLORS: Record<keyof typeof APP_THEME_COLORS, string> = {
  bgPrimary: "#101A29",
  bgSecondary: "#172337",
  surface: "#223149",
  border: "#354762",
  textPrimary: "#F2F6FF",
  textSecondary: "#C2D0E4",
  textMuted: "#9EB0C9",
  accentPurple: "#BFB1FC",
  accentBlue: "#A0BAFF",
  accentCyan: "#7DE0D1",
  accentOrange: "#FFC196",
  accentPink: "#FFA9D0",
  success: "#8CDEBE",
  danger: "#FFABB4",
  dangerDark: "#852534",
};

export type AppColors = Record<keyof typeof APP_COLORS, string>;

export const DARK_APP_COLORS: AppColors = {
  ...APP_COLORS,
  surfacePrimary: DARK_THEME_COLORS.bgPrimary,
  surfaceCard: DARK_THEME_COLORS.bgSecondary,
  surfaceElevated: DARK_THEME_COLORS.surface,
  textPrimary: DARK_THEME_COLORS.textPrimary,
  textSecondary: DARK_THEME_COLORS.textSecondary,
  textMuted: DARK_THEME_COLORS.textMuted,
  border: DARK_THEME_COLORS.border,
  actionPrimary: DARK_THEME_COLORS.accentBlue,
  actionFill: "#3159B3",
  actionSecondary: DARK_THEME_COLORS.accentPurple,
  actionNeutral: DARK_THEME_COLORS.surface,
  statement: "#223A5C",
  success: DARK_THEME_COLORS.success,
  danger: DARK_THEME_COLORS.danger,
};
