import { render, screen } from '@testing-library/react-native';
import * as Native from 'react-native';

import HistoryScreen from '@/app/(tabs)/history';
import { sampleFocusSessions } from '@/data/sample-focus-sessions';
import { AppThemeProvider } from '@/theme/theme-context';
import { lightColors } from '@/theme/tokens';

// The unrelated weekly tiles load native Worklets when rendering their values.
jest.mock('@/components/ui/StatTile', () => ({ StatTile: () => null }));

afterEach(() => jest.restoreAllMocks());

test('history follows the device palette for the session title, score and time', () => {
  jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
  render(<AppThemeProvider mode="system"><HistoryScreen /></AppThemeProvider>);
  const sample = sampleFocusSessions[0];
  expect(screen.getByText(sample.title)).toHaveStyle({ color: lightColors.text });
  expect(screen.getByText(String(sample.score))).toHaveStyle({ color: lightColors.text });
  expect(screen.getByText(sample.time)).toHaveStyle({ color: lightColors.muted });
});
