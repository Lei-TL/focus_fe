import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IoniconName } from '@/components/ui/icons';
import { colors, fonts, radius, shadows } from '@/theme/tokens';

type TabIconProps = {
  focused: boolean;
  color: ColorValue;
  outline: IoniconName;
  filled: IoniconName;
};

function TabIcon({ focused, color, outline, filled }: TabIconProps) {
  return (
    <View style={[styles.iconWrap, focused ? styles.iconWrapActive : null]}>
      <Ionicons
        color={color as string}
        name={focused ? filled : outline}
        size={20}
      />
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryDeep,
        tabBarInactiveTintColor: colors.muted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          ...shadows.tabBar,
        },
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Công việc',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              color={color}
              filled="checkbox"
              focused={focused}
              outline="checkbox-outline"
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
        name="history"
        options={{
          title: 'Lịch sử',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon color={color} filled="time" focused={focused} outline="time-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="garden"
        options={{
          title: 'Vườn cây',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon color={color} filled="leaf" focused={focused} outline="leaf-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Hồ sơ',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon color={color} filled="person" focused={focused} outline="person-outline" />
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
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.primarySoft,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.1,
    marginTop: 2,
  },
});
