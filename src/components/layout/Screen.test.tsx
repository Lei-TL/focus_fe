import { render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';
import { RadialGradient } from 'react-native-svg';

import { Screen, ScreenBackground } from '@/components/layout/Screen';
import { AppThemeProvider } from '@/theme/theme-context';

describe('ScreenBackground', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders ambient backdrop in both day and night modes with pointerEvents="none"', () => {
    jest.useFakeTimers();

    jest.setSystemTime(new Date('2026-12-14T02:00:00Z')); // 09:00 Asia/Ho_Chi_Minh (day)
    const dayTree = render(
      <AppThemeProvider timeZoneId="Asia/Ho_Chi_Minh">
        <ScreenBackground />
      </AppThemeProvider>
    );
    const dayRoot = dayTree.UNSAFE_getByType(View);
    expect(dayRoot.props.pointerEvents).toBe('none');
    expect(dayTree.UNSAFE_getAllByType(RadialGradient)).toHaveLength(3);
    dayTree.unmount();

    jest.setSystemTime(new Date('2026-12-14T14:00:00Z')); // 21:00 Asia/Ho_Chi_Minh (night)
    const nightTree = render(
      <AppThemeProvider timeZoneId="Asia/Ho_Chi_Minh">
        <ScreenBackground />
      </AppThemeProvider>
    );
    const nightRoot = nightTree.UNSAFE_getByType(View);
    expect(nightRoot.props.pointerEvents).toBe('none');
    expect(nightTree.UNSAFE_getAllByType(RadialGradient)).toHaveLength(3);
  });

  it('uses distinct RadialGradient ids when two ScreenBackground instances mount together', () => {
    const tree = render(
      <AppThemeProvider timeZoneId="Asia/Ho_Chi_Minh">
        <ScreenBackground />
        <ScreenBackground />
      </AppThemeProvider>
    );

    const gradients = tree.UNSAFE_getAllByType(RadialGradient);
    expect(gradients).toHaveLength(6);
    const ids = gradients.map((node) => node.props.id);
    expect(new Set(ids).size).toBe(6);
  });
});

describe('Screen', () => {
  it('renders title, subtitle, and children', () => {
    render(
      <AppThemeProvider timeZoneId="Asia/Ho_Chi_Minh">
        <Screen subtitle="Ghi chú ngắn" title="Công việc">
          <Text>Nội dung thử</Text>
        </Screen>
      </AppThemeProvider>
    );

    expect(screen.getByText('Công việc')).toBeTruthy();
    expect(screen.getByText('Ghi chú ngắn')).toBeTruthy();
    expect(screen.getByText('Nội dung thử')).toBeTruthy();
  });
});
