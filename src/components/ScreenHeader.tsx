import { Feather } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/src/theme/colors';
import { radius } from '@/src/theme/radius';
import { spacing } from '@/src/theme/spacing';
import { typography } from '@/src/theme/typography';
import { useI18n } from '@/src/i18n/I18nProvider';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightAccessory?: ReactNode;
}

/**
 * A quiet app bar, not a hero panel.
 *
 * It used to be a filled dark-green card with a 25px 800-weight title, a
 * sentence explaining the screen and a build-variant badge, repeated on 25
 * screens. That block outweighed the actual content everywhere it appeared.
 * Now it is a title, an optional one-line context, and an accessory.
 */
export function ScreenHeader({
  title,
  subtitle,
  showBackButton = false,
  onBackPress,
  rightAccessory,
}: ScreenHeaderProps) {
  const { copy, isRtl } = useI18n();
  const localizedTitle = copy(title);
  const localizedSubtitle = subtitle ? copy(subtitle) : undefined;

  return (
    <View style={styles.container}>
      <View style={[styles.row, isRtl && styles.rowRtl]}>
        <View style={[styles.leading, isRtl && styles.leadingRtl]}>
          {showBackButton ? (
            <Pressable
              accessibilityHint={copy("Revient à l'écran précédent")}
              accessibilityLabel={copy('Retour')}
              accessibilityRole="button"
              hitSlop={10}
              onPress={onBackPress}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <Feather color={colors.text} name="chevron-left" size={22} />
            </Pressable>
          ) : null}
          <View style={styles.copy}>
            <Text
              accessibilityRole="header"
              numberOfLines={2}
              style={[styles.title, isRtl && styles.rtlText]}>
              {localizedTitle}
            </Text>
            {localizedSubtitle ? (
              <Text numberOfLines={2} style={[styles.subtitle, isRtl && styles.rtlText]}>
                {localizedSubtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {rightAccessory ? <View style={styles.right}>{rightAccessory}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: spacing.sm,
    paddingTop: spacing.xs,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  leading: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    minWidth: 0,
  },
  leadingRtl: {
    flexDirection: 'row-reverse',
  },
  backButton: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 32,
    justifyContent: 'center',
    marginLeft: -6,
    width: 32,
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    color: colors.text,
    flexShrink: 1,
    ...typography.heading,
  },
  subtitle: {
    color: colors.textMuted,
    flexShrink: 1,
    ...typography.label,
    fontWeight: '400',
  },
  right: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rtlText: {
    writingDirection: 'rtl',
  },
  pressed: {
    opacity: 0.6,
  },
});
