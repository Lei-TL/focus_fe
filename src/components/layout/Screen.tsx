import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useId, type PropsWithChildren, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { PressableScale } from '@/components/ui/PressableScale';
import { useAppTheme } from '@/theme/theme-context';
import { layout, radius, spacing, text } from '@/theme/tokens';

type Props = PropsWithChildren<{
  title: string;
  eyebrow?: string;
  subtitle?: string;
  onBack?: () => void;
  backTestID?: string;
  backAccessibilityLabel?: string;
  action?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}>;

export function ScreenBackground() {
  const { colors, isDark } = useAppTheme();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const warmId = `${uid}-warm`;
  const skyId = `${uid}-sky`;
  const lowId = `${uid}-low`;

  const diagonalColors: readonly [string, string, string] = isDark
    ? ['#132846', '#0B192D', '#081322']
    : ['#E9F2F7', '#F6F3EC', '#F1ECE1'];

  const warmColor = isDark ? '#F4B86A' : '#F2C27E';
  const warmOpacities = isDark ? [0.11, 0.035, 0] : [0.15, 0.055, 0];
  const skyColor = isDark ? '#5BA0E0' : '#93C6E2';
  const skyOpacities = isDark ? [0.13, 0.04, 0] : [0.17, 0.055, 0];
  const lowColor = isDark ? '#2D6399' : '#D2E5EF';
  const lowOpacities = isDark ? [0.1, 0.03, 0] : [0.2, 0.07, 0];

  const vineStroke = isDark ? '#8BCCFF' : '#245C78';
  const strokeOpacity = isDark ? 0.062 : 0.075;
  const veinOpacity = isDark ? 0.04 : 0.048;
  const leafFill = isDark ? '#8BCCFF' : '#286B87';
  const leafFillOpacity = isDark ? 0.025 : 0.032;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={diagonalColors}
        end={{ x: 0.94, y: 1 }}
        locations={[0, 0.5, 1]}
        pointerEvents="none"
        start={{ x: 0.06, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        accessible={false}
        height="100%"
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 390 844"
        width="100%"
      >
        <Defs>
          <RadialGradient cx="342" cy="118" gradientUnits="userSpaceOnUse" id={warmId} r="235">
            <Stop offset="0" stopColor={warmColor} stopOpacity={warmOpacities[0]} />
            <Stop offset="0.52" stopColor={warmColor} stopOpacity={warmOpacities[1]} />
            <Stop offset="1" stopColor={warmColor} stopOpacity={warmOpacities[2]} />
          </RadialGradient>
          <RadialGradient cx="36" cy="72" gradientUnits="userSpaceOnUse" id={skyId} r="225">
            <Stop offset="0" stopColor={skyColor} stopOpacity={skyOpacities[0]} />
            <Stop offset="0.52" stopColor={skyColor} stopOpacity={skyOpacities[1]} />
            <Stop offset="1" stopColor={skyColor} stopOpacity={skyOpacities[2]} />
          </RadialGradient>
          <RadialGradient cx="48" cy="768" gradientUnits="userSpaceOnUse" id={lowId} r="250">
            <Stop offset="0" stopColor={lowColor} stopOpacity={lowOpacities[0]} />
            <Stop offset="0.52" stopColor={lowColor} stopOpacity={lowOpacities[1]} />
            <Stop offset="1" stopColor={lowColor} stopOpacity={lowOpacities[2]} />
          </RadialGradient>
        </Defs>
        <Circle cx="342" cy="118" fill={`url(#${warmId})`} r="235" />
        <Circle cx="36" cy="72" fill={`url(#${skyId})`} r="225" />
        <Circle cx="48" cy="768" fill={`url(#${lowId})`} r="250" />
        <G strokeLinecap="round" strokeLinejoin="round">
          {/* Top-right peripheral vine sprig */}
          <Path
            d="M 402 18 C 372 44, 348 86, 332 122 C 320 148, 306 164, 294 174"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.35}
          />
          <Path
            d="M 326 135 C 314 146, 314 162, 324 168 C 331 172, 333 162, 326 158"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={veinOpacity}
            strokeWidth={1}
          />
          <Path
            d="M 362 62 C 344 50, 324 54, 318 72 C 334 79, 352 74, 362 62 Z"
            fill={leafFill}
            fillOpacity={leafFillOpacity}
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.15}
          />
          <Path
            d="M 360 63 Q 340 64 322 71"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={veinOpacity}
            strokeWidth={0.85}
          />
          <Path
            d="M 340 104 C 358 100, 376 112, 376 130 C 358 134, 344 122, 340 104 Z"
            fill={leafFill}
            fillOpacity={leafFillOpacity}
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.15}
          />
          <Path
            d="M 342 106 Q 358 116 373 127"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={veinOpacity}
            strokeWidth={0.85}
          />
          <Path
            d="M 314 148 C 296 142, 278 152, 276 168 C 294 172, 308 162, 314 148 Z"
            fill={leafFill}
            fillOpacity={leafFillOpacity}
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.1}
          />
          <Path
            d="M 312 150 Q 296 156 280 166"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={veinOpacity}
            strokeWidth={0.8}
          />

          {/* Bottom-left peripheral vine sprig */}
          <Path
            d="M -12 798 C 26 774, 62 746, 94 718 C 108 706, 118 696, 126 690"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.3}
          />
          <Path
            d="M 52 752 C 42 734, 48 714, 66 708 C 74 724, 66 742, 52 752 Z"
            fill={leafFill}
            fillOpacity={leafFillOpacity}
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.1}
          />
          <Path
            d="M 53 750 Q 57 730 65 712"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={veinOpacity}
            strokeWidth={0.8}
          />
          <Path
            d="M 96 716 C 114 714, 130 726, 130 742 C 112 744, 98 732, 96 716 Z"
            fill={leafFill}
            fillOpacity={leafFillOpacity}
            stroke={vineStroke}
            strokeOpacity={strokeOpacity}
            strokeWidth={1.05}
          />
          <Path
            d="M 98 718 Q 112 728 127 739"
            fill="none"
            stroke={vineStroke}
            strokeOpacity={veinOpacity}
            strokeWidth={0.8}
          />
        </G>
      </Svg>
    </View>
  );
}

export function Screen({
  title,
  eyebrow,
  subtitle,
  onBack,
  backTestID,
  backAccessibilityLabel = 'Quay lại',
  action,
  contentStyle,
  children,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScreenBackground />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.content, contentStyle]}>
          <View style={styles.header}>
            {onBack ? (
              <PressableScale
                accessibilityLabel={backAccessibilityLabel}
                onPress={onBack}
                scaleTo={0.94}
                style={[styles.backButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
                testID={backTestID}
              >
                <Ionicons color={colors.primaryDeep} name="chevron-back" size={22} />
              </PressableScale>
            ) : null}
            <View style={styles.headerCopy}>
              {eyebrow ? <Text style={[text.caption, { color: colors.primary }]}>{eyebrow}</Text> : null}
              <Text accessibilityRole="header" style={[text.h1, { color: colors.text }]}>{title}</Text>
              {subtitle ? <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text> : null}
            </View>
            {action ? <View style={styles.action}>{action}</View> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  backdrop: {
    overflow: 'hidden',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: layout.screenGap,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.xxs,
    paddingBottom: spacing.xs,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  subtitle: {
    ...text.small,
    maxWidth: 420,
  },
  action: {
    paddingTop: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
