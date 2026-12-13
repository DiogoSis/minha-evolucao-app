import { useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, type ScrollView, type Text } from 'react-native';
import { space } from '../../ui/theme';

/** Moves screen-reader focus to a node after the tab transition settles. */
export function focusLater(ref: { current: Text | null }, delay: number) {
  return setTimeout(() => {
    const node = ref.current && findNodeHandle(ref.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, delay);
}

/**
 * "Pesar" from Hoje: scroll to the capture card and move screen-reader focus there. Runs again for every
 * `request`, so tapping "Pesar" twice still scrolls.
 */
export function useFocusCapture(focus: boolean | undefined, request: number | undefined) {
  const scroll = useRef<ScrollView>(null);
  const capture = useRef<Text>(null);
  const captureY = useRef(0);
  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => {
      scroll.current?.scrollTo({ y: Math.max(0, captureY.current - space.lg), animated: true });
    }, 350);
    const focusTimer = focusLater(capture, 350);
    return () => {
      clearTimeout(timer);
      clearTimeout(focusTimer);
    };
  }, [focus, request]);
  const onCaptureLayout = (y: number) => {
    captureY.current = y;
  };
  return { scroll, capture, onCaptureLayout };
}
