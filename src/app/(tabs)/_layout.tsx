import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RunningSessionBar } from '@/components/sessions/RunningSessionBar';
import type { IoniconName } from '@/components/ui/icons';
import { useSession } from '@/context/session-context';
import { useAppTheme } from '@/theme/theme-context';
import { fonts } from '@/theme/tokens';

type TabIconProps = {
  focused: boolean;
  color: ColorValue;
  outline: IoniconName;
  filled: IoniconName;
};

function TabIcon({ focused, color, outline, filled }: TabIconProps) {
  return (
    <View style={styles.iconWrap}>
      <Ionicons
        color={color as string}
        name={focused ? filled : outline}
        size={23}
      />
    </View>
  );
}

function SessionTabs(props: BottomTabBarProps) {
  const { state } = useSession();
  const focusedTab = props.state.routes[props.state.index].name;
  if (state.kind === 'active' && focusedTab === 'focus') return null;

  return (
    <>
      {state.kind === 'active' ? <RunningSessionBar session={state.session} /> : null}
      <BottomTabBar {...props} />
    </>
  );
}

export default function TabLayout() {
  const { colors } = useAppTheme();
  const narrow = useWindowDimensions().width < 355;
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      tabBar={props => <SessionTabs {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: narrow ? styles.compactLabel : styles.label,
      }}
    >
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Workspace',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              color={color}
              filled="layers"
              focused={focused}
              outline="layers-outline"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: 'Tập trung',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon color={color} filled="timer" focused={focused} outline="timer-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="garden"
        options={{
          title: 'Vườn',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon color={color} filled="leaf" focused={focused} outline="leaf-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Thống kê',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon color={color} filled="stats-chart" focused={focused} outline="stats-chart-outline" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 42,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    marginTop: 2,
  },
  compactLabel: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: -0.2,
    marginTop: 2,
  },
});
