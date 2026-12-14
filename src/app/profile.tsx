import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { DurationSheet } from '@/components/sessions/DurationSheet';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { IoniconName } from '@/components/ui/icons';
import { useAuth } from '@/context/auth-context';
import { useDisplayPreferences } from '@/context/display-preferences';
import { readLastDurationMinutes } from '@/services/duration-preference';
import { clampSessionMinutes } from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, spacing, text } from '@/theme/tokens';

const themeNames = {
  auto: 'Theo giờ trong ngày',
  light: 'Sáng',
  dark: 'Tối',
  system: 'Theo hệ thống',
};

type SettingProps = {
  icon: IoniconName;
  label: string;
  value?: string;
  onPress?: () => void;
  disabled?: boolean;
  last?: boolean;
  children?: ReactNode;
};

function Setting({ icon, label, value, onPress, disabled, last, children }: SettingProps) {
  const { colors } = useAppTheme();
  const row = (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline }]}>
      <Ionicons accessible={false} name={icon} color={colors.muted} size={20} />
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {value ? <Text style={[styles.value, { color: colors.muted }]}>{value}</Text> : null}
      {children}
      {onPress ? <Ionicons accessible={false} name="chevron-forward" color={colors.muted} size={16} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {row}
    </Pressable>
  ) : row;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, logout } = useAuth();
  const { mode, setMode, colors } = useAppTheme();
  const {
    durationMinutes, ready, reduceMotion, systemReduceMotion,
    setDurationMinutes, setReduceMotion,
  } = useDisplayPreferences();
  const [sheet, setSheet] = useState<'duration' | 'theme' | null>(null);
  const [lastMinutes, setLastMinutes] = useState<number | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const userId = profile?.id;
  useEffect(() => {
    if (!userId || durationMinutes !== null) return;
    let active = true;
    void readLastDurationMinutes(userId).then(value => { if (active) setLastMinutes(value); });
    return () => { active = false; };
  }, [userId, durationMinutes]);

  const minutes = durationMinutes ?? lastMinutes ?? clampSessionMinutes(profile?.defaultSessionMinutes);
  const displayName = profile?.displayName || 'Người dùng Focus';
  const switchTrack = { true: colors.primary, false: colors.border };
  return (
    <Screen
      title="Hồ sơ"
      onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/tasks')}
    >
      <View style={styles.account}>
        <Avatar name={displayName} size={72} />
        <View style={styles.identity}>
          <Text style={[text.h2, { color: colors.text }]}>{displayName}</Text>
          <Text style={[text.body, { color: colors.muted }]}>{profile?.email}</Text>
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.muted }]}>Tập trung</Text>
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <Setting
            icon="stopwatch-outline" label="Thời lượng" value={ready ? `${minutes} phút` : '…'}
            disabled={!ready} onPress={() => setSheet('duration')}
          />
          <Setting icon="globe-outline" label="Múi giờ" value={profile?.timeZoneId || 'Chưa thiết lập'} last />
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.muted }]}>Giao diện</Text>
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <Setting
            icon="desktop-outline" label="Chủ đề" value={ready ? themeNames[mode] : '…'}
            disabled={!ready} onPress={() => setSheet('theme')}
          />
          <Setting icon="speedometer-outline" label="Giảm chuyển động" last>
            <Switch
              accessibilityRole="switch" accessibilityLabel="Giảm chuyển động"
              accessibilityState={{ checked: reduceMotion, disabled: !ready || systemReduceMotion }}
              disabled={!ready || systemReduceMotion}
              value={reduceMotion} onValueChange={setReduceMotion} trackColor={switchTrack}
            />
          </Setting>
        </View>
        {ready && reduceMotion ? (
          <Text style={[styles.hint, { color: colors.muted }]}>
            {systemReduceMotion
              ? 'Thiết bị đang bật giảm chuyển động.'
              : 'Đang giảm chuyển động và tạm dừng gió trong Vườn.'}
          </Text>
        ) : null}
      </View>
      <Button
        label="Đăng xuất"
        variant="ghost"
        testID="profile-logout"
        loading={loggingOut}
        onPress={() => setConfirmLogout(true)}
      />
      <ConfirmDialog
        cancelLabel="Ở lại"
        confirmLabel="Đăng xuất"
        destructive
        loading={loggingOut}
        message="Bạn sẽ cần đăng nhập lại để tiếp tục theo dõi công việc và Vườn cây."
        onCancel={() => {
          if (!loggingOut) setConfirmLogout(false);
        }}
        onConfirm={() => {
          setConfirmLogout(false);
          setLoggingOut(true);
          void logout();
        }}
        testIDPrefix="profile-logout-confirm"
        title="Đăng xuất khỏi Focus?"
        visible={confirmLogout}
      />
      {sheet === 'duration' ? (
        <DurationSheet
          minutes={minutes}
          onDismiss={() => setSheet(null)}
          onApply={chosen => { setDurationMinutes(chosen); setSheet(null); }}
        />
      ) : null}
      {sheet === 'theme' ? (
        <BottomSheet
          visible title="Chủ đề" onClose={() => setSheet(null)}
          closeTestID="profile-theme-close" testID="profile-theme"
        >
          <View accessibilityRole="radiogroup">
            {(['auto', 'light', 'dark'] as const).map(choice => (
              <Pressable
                key={choice}
                accessibilityRole="radio"
                accessibilityLabel={themeNames[choice]}
                accessibilityState={{ checked: mode === choice }}
                onPress={() => { setMode(choice); setSheet(null); }}
                style={[styles.sheetRow, { borderBottomColor: colors.hairline }]}
              >
                <Text style={[styles.label, { color: colors.text }]}>{themeNames[choice]}</Text>
                <Ionicons
                  name={mode === choice ? 'radio-button-on-outline' : 'radio-button-off-outline'}
                  color={mode === choice ? colors.warm : colors.muted} size={24}
                />
              </Pressable>
            ))}
          </View>
        </BottomSheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  account: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingBottom: spacing.md,
  },
  identity: { flex: 1, minWidth: 0, gap: spacing.xxs },
  section: { gap: spacing.xs },
  heading: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, paddingHorizontal: spacing.xxs },
  group: { borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  row: {
    minHeight: 56, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
  },
  sheetRow: {
    minHeight: 54, paddingVertical: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
  },
  label: { ...text.bodyMedium, flex: 1 },
  value: { ...text.small, maxWidth: '60%', textAlign: 'right' },
  hint: { ...text.small, marginTop: spacing.xxs, paddingHorizontal: spacing.xxs },
  pressed: { opacity: 0.65 },
});
