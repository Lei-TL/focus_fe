import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import type { IoniconName } from '@/components/ui/icons';
import { PressableScale } from '@/components/ui/PressableScale';
import { colors, fonts, radius, spacing, text } from '@/theme/tokens';

export type TextFieldTrailingAction = {
  icon: IoniconName;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
};

type Props = TextInputProps & {
  label?: string;
  icon?: IoniconName;
  error?: string;
  hint?: string;
  /** Icon button pinned to the right edge, e.g. show/hide password. */
  trailingAction?: TextFieldTrailingAction;
  containerStyle?: StyleProp<ViewStyle>;
};

export function TextField({
  label,
  icon,
  error,
  hint,
  trailingAction,
  containerStyle,
  style,
  multiline,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);

  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputShell,
          multiline ? styles.inputShellMultiline : null,
          focused && !hasError ? styles.focused : null,
          hasError ? styles.invalid : null,
          !editable ? styles.disabled : null,
        ]}
      >
        {icon ? (
          <Ionicons
            color={focused ? colors.primary : colors.muted}
            name={icon}
            size={18}
            style={styles.icon}
          />
        ) : null}
        <TextInput
          {...rest}
          editable={editable}
          multiline={multiline}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            icon ? styles.inputWithIcon : null,
            trailingAction ? styles.inputWithTrailing : null,
            multiline ? styles.multiline : null,
            style,
          ]}
        />
        {trailingAction ? (
          <PressableScale
            accessibilityLabel={trailingAction.accessibilityLabel}
            disabled={trailingAction.disabled || !editable}
            hitSlop={4}
            onPress={trailingAction.onPress}
            scaleTo={0.92}
            style={styles.trailing}
            testID={trailingAction.testID}
          >
            <Ionicons color={colors.primaryDeep} name={trailingAction.icon} size={20} />
          </PressableScale>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    ...text.label,
  },
  inputShell: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  inputShellMultiline: {
    minHeight: 112,
    justifyContent: 'flex-start',
  },
  focused: {
    borderColor: colors.primary,
    backgroundColor: '#FCFAF4',
  },
  invalid: {
    borderColor: colors.danger,
    backgroundColor: '#FFFBF9',
  },
  disabled: {
    opacity: 0.6,
  },
  icon: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.md,
    zIndex: 1,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  inputWithIcon: {
    paddingLeft: 46,
  },
  inputWithTrailing: {
    paddingRight: 52,
  },
  multiline: {
    minHeight: 110,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  trailing: {
    position: 'absolute',
    right: 4,
    top: 4,
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  hint: {
    ...text.small,
  },
});
