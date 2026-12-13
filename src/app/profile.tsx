import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { DurationSheet } from '@/components/sessions/DurationSheet';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import type { IoniconName } from '@/components/ui/icons';
import { useAuth } from '@/context/auth-context';
import { useDisplayPreferences } from '@/context/display-preferences';
import { readLastDurationMinutes } from '@/services/duration-preference';
import { clampSessionMinutes } from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { spacing, text } from '@/theme/tokens';

const themeNames = { dark: 'Tối', system: 'Theo hệ thống' };

type SettingProps = {
  icon: IoniconName;
  label: string;
  value?: string;
  onPress?: () => void;
  disabled?: boolean;
  children?: ReactNode;
};

function Setting({ icon, label, value, onPress, disabled, children }: SettingProps) {
  const { colors } = useAppTheme();
  const row = (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Ionicons accessible={false} name={icon} color={colors.text} size={23} />
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {value ? <Text style={[styles.value, { color: colors.muted }]}>{value}</Text> : null}
      {children}
      {onPress ? <Ionicons accessible={false} name="chevron-forward" color={colors.text} size={18} /> : null}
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
    durationMinutes, ready, reduceMotion, systemReduceMotion, windEnabled,
    setDurationMinutes, setReduceMotion, setWindEnabled,
  } = useDisplayPreferences();
  const [sheet, setSheet] = useState<'duration' | 'theme' | null>(null);
  const [lastMinutes, setLastMinutes] = useState<number | null>(null);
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
      <View style={[styles.account, { borderBottomColor: colors.border }]}>
        <Avatar name={displayName} size={76} />
        <View style={styles.identity}>
          <Text style={[text.h2, { color: colors.text }]}>{displayName}</Text>
          <Text style={[text.body, { color: colors.muted }]}>{profile?.email}</Text>
        </View>
      </View>
      <View>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Tập trung</Text>
        <Setting
          icon="stopwatch-outline" label="Thời lượng" value={ready ? `${minutes} phút` : '…'}
          disabled={!ready} onPress={() => setSheet('duration')}
        />
        <Setting icon="globe-outline" label="Múi giờ" value={profile?.timeZoneId || 'Chưa thiết lập'} />
      </View>
      <View>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>Giao diện</Text>
        <Setting
          icon="desktop-outline" label="Chủ đề" value={ready ? themeNames[mode] : '…'}
          disabled={!ready} onPress={() => setSheet('theme')}
        />
        <Setting icon="speedometer-outline" label="Giảm chuyển động">
          <Switch
            accessibilityRole="switch" accessibilityLabel="Giảm chuyển động"
            accessibilityState={{ checked: reduceMotion, disabled: !ready || systemReduceMotion }}
            disabled={!ready || systemReduceMotion}
            value={reduceMotion} onValueChange={setReduceMotion} trackColor={switchTrack}
          />
        </Setting>
        <Setting icon="leaf-outline" label="Gió trong Vườn">
          <Switch
            accessibilityRole="switch" accessibilityLabel="Gió trong Vườn"
            accessibilityState={{ checked: windEnabled, disabled: !ready || reduceMotion }}
            disabled={!ready || reduceMotion}
            value={windEnabled} onValueChange={setWindEnabled} trackColor={switchTrack}
          />
        </Setting>
        {ready && reduceMotion ? (
          <Text style={[styles.hint, { color: colors.muted }]}>
            {systemReduceMotion
              ? 'Thiết bị đang bật giảm chuyển động. Gió tạm dừng.'
              : 'Tắt giảm chuyển động để bật lại gió.'}
          </Text>
        ) : null}
      </View>
      <Button
        label="Đăng xuất"
        variant="ghost"
        testID="profile-logout"
        loading={loggingOut}
        onPress={() => {
          setLoggingOut(true);
          void logout();
        }}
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
            {(['dark', 'system'] as const).map(choice => (
              <Pressable
                key={choice}
                accessibilityRole="radio"
                accessibilityLabel={themeNames[choice]}
                accessibilityState={{ checked: mode === choice }}
                onPress={() => { setMode(choice); setSheet(null); }}
                style={[styles.row, { borderBottomColor: colors.border }]}
              >
                <Text style={[styles.label, { color: colors.text }]}>{themeNames[choice]}</Text>
                <Ionicons
                  name={mode === choice ? 'radio-button-on-outline' : 'radio-button-off-outline'}
                  color={mode === choice ? colors.primary : colors.muted} size={26}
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
    paddingBottom: spacing.xl, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  identity: { flex: 1, minWidth: 0, gap: spacing.xxs },
  heading: { ...text.h2, marginBottom: spacing.xs },
  row: {
    minHeight: 58, paddingVertical: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
  },
  label: { ...text.bodyMedium, flex: 1 },
  value: { ...text.body, maxWidth: '60%', textAlign: 'right' },
  hint: { ...text.small, marginTop: spacing.sm },
  pressed: { opacity: 0.65 },
});
