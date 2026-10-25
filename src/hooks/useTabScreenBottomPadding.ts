import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Bottom padding for scroll views that live inside a tab navigator.
 *
 * The tenant/owner/agency tab bars are drawn at a fixed height (68) and float
 * over the scene, so a screen's own content padding has to clear them. Without
 * this, the last card or row sits under the bar — visible in the original
 * profile and pay screenshots.
 */
export function useTabScreenBottomPadding(extra = 24) {
  const insets = useSafeAreaInsets();

  return extra + 68 + insets.bottom;
}
