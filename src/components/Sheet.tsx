import type { ReactNode } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';
import { KeyboardScrollView } from './KeyboardDone';

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Runs each time the sheet finishes opening. */
  onShow?: () => void;
  /** The close button's label: "Done", or "Close" where nothing gets done. */
  closeLabel?: string;
  /** Changing it starts the page over at the top, for pages that swap what they show. */
  contentKey?: string;
  children: ReactNode;
};

/** A page sheet with a title and a close button, the frame every menu page uses. */
export function Sheet({ title, contentKey, children, ...frame }: Props) {
  const { c } = useTheme();
  return (
    <SheetFrame {...frame} header={<Text style={[styles.title, { color: c.text }]}>{title}</Text>}>
      <SheetScroll contentKey={contentKey}>{children}</SheetScroll>
    </SheetFrame>
  );
}

/**
 * The sheet itself: the slide-up page, with `header` on the left of the top
 * bar and the close button on the right. The body is `children`, usually a
 * SheetScroll.
 */
export function SheetFrame({
  visible,
  onClose,
  onShow,
  closeLabel = 'Done',
  header,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  closeLabel?: string;
  header: ReactNode;
  children: ReactNode;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={onShow}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.sheet,
          { backgroundColor: c.bg, paddingTop: Platform.OS === 'android' ? insets.top : 0 },
        ]}
      >
        <View style={[styles.header, { borderBottomColor: c.border }]}>
          <View style={styles.headerMain}>{header}</View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={[styles.done, { color: c.text }]}>{closeLabel}</Text>
          </Pressable>
        </View>

        {children}
      </View>
    </Modal>
  );
}

/** A sheet's scrolling body, centred and capped in width like every page. */
export function SheetScroll({ contentKey, children }: { contentKey?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.flex}>
      <KeyboardScrollView
        key={contentKey}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={styles.content}>{children}</View>
      </KeyboardScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerMain: { flexShrink: 1 },
  title: { fontSize: 18, fontWeight: '700' },
  done: { fontSize: 16, fontWeight: '600' },
  scroll: { paddingHorizontal: 16, paddingTop: 12 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
});
