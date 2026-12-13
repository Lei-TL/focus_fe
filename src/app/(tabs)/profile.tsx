import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconBadge, type IconBadgeTone } from '@/components/ui/IconBadge';
import type { IoniconName } from '@/components/ui/icons';
import { Pill } from '@/components/ui/Pill';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/theme/theme-context';
import { colors, fonts, gradients, radius, shadows, spacing, text } from '@/theme/tokens';

const ROLE_LABELS: Record<string, string> = {
  User: 'Người dùng',
  Member: 'Thành viên',
  Admin: 'Quản trị viên',
  Owner: 'Chủ vườn',
};

function roleLabel(role: string | undefined | null): string {
  if (!role) {
    return 'Thành viên';
  }
  return ROLE_LABELS[role] ?? role;
}

export default function ProfileScreen() {
  const { colors } = useAppTheme();
  const { profile, logout } = useAuth();
  const displayName = profile?.displayName ?? 'Người dùng Focus';
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen
      eyebrow="Tài khoản"
      subtitle="Thông tin nhỏ gọn về bạn và khu vườn tập trung."
      title="Hồ sơ"
    >
      <LinearGradient
        colors={gradients.hero}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.hero}
      >
        <View pointerEvents="none" style={styles.heroRing} />
        <Avatar name={displayName} size={72} tone="surface" />
        <View style={styles.heroCopy}>
          <Text numberOfLines={2} style={styles.name}>
            {displayName}
          </Text>
          {profile?.email ? (
            <Text numberOfLines={1} style={styles.email}>
              {profile.email}
            </Text>
          ) : null}
          <Pill
            icon="shield-checkmark-outline"
            label={roleLabel(profile?.role)}
            tone="light"
          />
        </View>
      </LinearGradient>

      <Card padding="lg" style={styles.infoCard}>
        <SectionHeader subtitle="Dùng để tính thời gian và gợi ý thời lượng." title="Thông tin" />

        <InfoRow
          icon="globe-outline"
          label="Múi giờ"
          tone="sky"
          value={profile?.timeZoneId ?? 'Chưa thiết lập'}
        />
        <InfoRow
          icon="timer-outline"
          label="Thời lượng mặc định"
          tone="primarySoft"
          value={profile ? `${profile.defaultSessionMinutes} phút` : '50 phút'}
        />
        <InfoRow
          icon="shield-checkmark-outline"
          label="Vai trò"
          tone="accentSoft"
          value={roleLabel(profile?.role)}
        />
      </Card>

      <Card padding="lg" style={styles.appCard}>
        <SectionHeader subtitle="Thông tin bản cài đặt bạn đang dùng." title="Ứng dụng" />
        <View style={[styles.appRow, { borderTopColor: colors.border }]}>
          <IconBadge iconSize={18} name="information-circle-outline" size={42} tone="muted" />
          <View style={styles.rowCopy}>
            <Text style={[styles.rowLabel, { color: colors.muted }]}>Phiên bản</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{version}</Text>
          </View>
        </View>
      </Card>

      <Card padding="lg" style={styles.logoutCard}>
        <Text style={[styles.logoutHint, { color: colors.muted }]}>
          Khi đăng xuất, phiên làm việc trên thiết bị này sẽ được xóa.
        </Text>
        <Button
          icon="log-out-outline"
          label="Đăng xuất"
          onPress={() => void logout()}
          testID="profile-logout"
          variant="danger"
        />
      </Card>
    </Screen>
  );
}

function InfoRow({
  icon,
  label,
  value,
  tone,
}: {
  icon: IoniconName;
  label: string;
  value: string;
  tone: IconBadgeTone;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.infoRow, { borderTopColor: colors.border }]}>
      <IconBadge iconSize={16} name={icon} size={34} tone={tone} />
      <View style={styles.rowCopy}>
        <Text style={[styles.rowLabel, { color: colors.muted }]}>{label}</Text>
        <Text numberOfLines={1} style={[styles.rowValue, { color: colors.text }]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...shadows.floating,
  },
  heroRing: {
    position: 'absolute',
    right: -46,
    top: -70,
    width: 170,
    height: 170,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 227, 0.16)',
  },
  heroCopy: {
    flex: 1,
    gap: spacing.xxs,
    minWidth: 0,
  },
  name: {
    ...text.h2,
    color: colors.white,
  },
  email: {
    ...text.small,
    color: colors.onDarkMuted,
    marginBottom: spacing.xxs,
  },
  infoCard: {
    gap: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
  },
  rowCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  rowLabel: {
    ...text.small,
    fontSize: 12,
    lineHeight: 16,
  },
  rowValue: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  appCard: {
    gap: spacing.sm,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
  },
  logoutCard: {
    gap: spacing.sm,
  },
  logoutHint: {
    ...text.small,
    fontSize: 12,
    lineHeight: 17,
  },
});
