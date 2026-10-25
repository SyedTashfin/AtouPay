import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/src/i18n/I18nProvider';
import { colors } from '@/src/theme/colors';
import { radius } from '@/src/theme/radius';
import { spacing } from '@/src/theme/spacing';
import { typography } from '@/src/theme/typography';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  variant?: ButtonVariant;
  icon?: ReactNode;
  loading?: boolean;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  variant = 'primary',
  icon,
  loading = false,
}: PrimaryButtonProps) {
  const { copy } = useI18n();
  const isDisabled = disabled || loading;
  const localizedLabel = copy(label);
  const localizedAccessibilityLabel = accessibilityLabel
    ? copy(accessibilityLabel)
    : localizedLabel;
  const localizedAccessibilityHint = accessibilityHint ? copy(accessibilityHint) : undefined;

  return (
    <Pressable
      accessibilityHint={localizedAccessibilityHint}
      accessibilityLabel={localizedAccessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{
        busy: loading,
        disabled: isDisabled,
      }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isDisabled ? disabledVariantStyles[variant] : variantStyles[variant],
        pressed && !isDisabled && styles.pressed,
      ]}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={indicatorColors[variant]} size="small" />
        ) : (
          icon
        )}
        <Text style={[styles.label, isDisabled ? disabledLabelStyles[variant] : labelStyles[variant]]}>
          {loading ? copy('Traitement...') : localizedLabel}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: radius.md,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    paddingVertical: 14,
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  label: {
    ...typography.bodyStrong,
  },
  pressed: {
    opacity: 0.9,
  },
});

const variantStyles = StyleSheet.create({
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderWidth: 1,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 1,
  },
});

const labelStyles = StyleSheet.create({
  primary: {
    color: colors.surface,
  },
  secondary: {
    color: colors.text,
  },
  ghost: {
    color: colors.primary,
  },
});

const disabledVariantStyles = StyleSheet.create({
  primary: {
    backgroundColor: colors.border,
    borderColor: colors.border,
  },
  secondary: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  ghost: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.surfaceMuted,
  },
});

const disabledLabelStyles = StyleSheet.create({
  primary: {
    color: colors.textMuted,
  },
  secondary: {
    color: colors.textMuted,
  },
  ghost: {
    color: colors.textMuted,
  },
});

const indicatorColors = {
  ghost: colors.primaryDark,
  primary: colors.surface,
  secondary: colors.text,
} as const;
