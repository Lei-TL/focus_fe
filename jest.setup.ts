// Components render vector icons through a font file that Jest's asset
// registry does not provide. The glyphs are decorative in tests, so render an
// empty element instead of letting expo-font try to load the asset.
jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react') as typeof import('react');
  return {
    __esModule: true,
    default: () => React.createElement(React.Fragment),
  };
});

// AsyncStorage ships a native module that Jest cannot load; its documented
// in-memory mock keeps storage-backed preferences testable.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// expo-notifications and expo-haptics are native-only modules with no test
// implementation. The session-alerts service imports them at module load, so a
// shallow mock keeps that import from failing. Only the functions the service
// actually calls are mocked; `session-alerts.test.ts` drives them per test and
// asserts their arguments, so a call this module stops making shows up as an
// unused mock rather than hidden behaviour. It still cannot prove the platform
// accepts the call shape — that needs a development build on a real device.
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('scheduled-id'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  AndroidImportance: { MIN: 1, LOW: 2, DEFAULT: 3, HIGH: 4, MAX: 5, NONE: 0 },
  SchedulableTriggerInputTypes: {
    TIME_INTERVAL: 'timeInterval',
    DAILY: 'daily',
    WEEKLY: 'weekly',
    MONTHLY: 'monthly',
    YEARLY: 'yearly',
    DATE: 'date',
    CALENDAR: 'calendar',
  },
}));

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn().mockResolvedValue(true),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
