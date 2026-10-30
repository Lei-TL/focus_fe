import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';

describe('PressableScale', () => {
  test('carries the absolute layout on the outer pressable so it has a hit box', () => {
    render(
      <PressableScale
        onPress={jest.fn()}
        style={{
          position: 'absolute',
          right: 20,
          bottom: 20,
          minHeight: 52,
          paddingHorizontal: 20,
          backgroundColor: '#2E5A43',
        }}
        testID="fab"
      >
        <Text>Tạo việc</Text>
      </PressableScale>
    );

    const style = StyleSheet.flatten(screen.getByTestId('fab').props.style);

    expect(style.position).toBe('absolute');
    expect(style.right).toBe(20);
    expect(style.bottom).toBe(20);
    expect(style.minHeight).toBe(52);
    // Visual styling stays on the animated child; repeating the padding would
    // double the inset.
    expect(style.paddingHorizontal).toBeUndefined();
    expect(style.backgroundColor).toBeUndefined();
  });

  test('keeps a fixed-size absolute control clickable', () => {
    render(
      <PressableScale
        onPress={jest.fn()}
        style={{ position: 'absolute', right: 4, top: 4, width: 44, height: 44 }}
        testID="trailing"
      >
        <Text>Hiện mật khẩu</Text>
      </PressableScale>
    );

    const style = StyleSheet.flatten(screen.getByTestId('trailing').props.style);

    expect(style.position).toBe('absolute');
    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
  });

  test('still calls onPress when the outer pressable is pressed', () => {
    const onPress = jest.fn();
    render(
      <PressableScale onPress={onPress} testID="plain">
        <Text>Bấm</Text>
      </PressableScale>
    );

    fireEvent.press(screen.getByTestId('plain'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
