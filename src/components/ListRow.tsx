import { Feather } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/src/i18n/I18nProvider';
import { colors } from '@/src/theme/colors';
import { spacing } from '@/src/theme/spacing';
import { typography } from '@/src/theme/typography';

interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Feather.glyphMap;
  onPress?: () => void;
  accessory?: ReactNode;
  showDivider?: boolean;
  accessibilityHint?: string;
}

/**
 * A secondary action: 56px tall, hairline divider, no card, no shadow,
 * no coloured icon bubble. Cards are for content that needs a boundary;
 * rows are for things you tap one after another.
 */
export function ListRow({
  title,
  subtitle,
  icon,
  onPress,
  accessory,
  showDivider = true,
  accessibilityHint,
}: ListRowProps) {
  const { copy, isRtl } = useI18n();
  const localizedTitle = copy(title);
  const localizedSubtitle = subtitle ? copy(subtitle) : undefined;

  const body = (
    <>
      {icon ? (
        <View style={styles.icon}>
          <Feather color={colors.textSecondary} name={icon} size={18} />
        </View>
      ) : null}
      <View style={styles.copy}>
        <Text numberOfLines={1} style={[styles.title, isRtl && styles.rtlText]}>
          {localizedTitle}
        </Text>
        {localizedSubtitle ? (
          <Text numberOfLines={1} style={[styles.subtitle, isRtl && styles.rtlText]}>
            {localizedSubtitle}
          </Text>
        ) : null}
      </View>
      {accessory ?? (
        <Feather color={colors.borderStrong} name={isRtl ? 'chevron-left' : 'chevron-right'} size={18} />
      )}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, showDivider && styles.divider]}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityHint={accessibilityHint ?? localizedSubtitle}
      accessibilityLabel={localizedTitle}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, showDivider && styles.divider, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
    paddingVertical: 12,
  },
  divider: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    color: colors.text,
    ...typography.body,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textMuted,
    ...typography.caption,
  },
  rtlText: {
    writingDirection: 'rtl',
  },
  pressed: {
    opacity: 0.6,
  },
});
