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
import { useAppTheme } from '@/theme/theme-context';
import { darkColors, fonts, radius, spacing, text } from '@/theme/tokens';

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
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);

  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputShell,
          multiline ? styles.inputShellMultiline : null,
          {
            borderColor: hasError ? colors.danger : focused ? colors.warmBorder : colors.border,
            backgroundColor: hasError ? colors.dangerSoft : focused ? colors.surfaceRaised : colors.surfaceMuted,
          },
          !editable ? styles.disabled : null,
        ]}
      >
        {icon ? (
          <Ionicons
            color={hasError ? colors.danger : focused ? colors.primary : colors.muted}
            name={icon}
            size={18}
            style={styles.icon}
          />
        ) : null}
        <TextInput
          accessibilityLabel={label}
          keyboardAppearance={colors === darkColors ? 'dark' : 'light'}
          selectionColor={colors.primary}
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
            { color: colors.text },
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
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  inputShell: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 18,
    justifyContent: 'center',
  },
  inputShellMultiline: {
    minHeight: 112,
    justifyContent: 'flex-start',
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
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  hint: {
    ...text.small,
  },
});
