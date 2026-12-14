/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, Text } from 'react-native';
import TreeWind from './TreeWind';

let focusCleanup: (() => void) | undefined;
jest.mock('expo-router', () => ({ useFocusEffect: (fn: () => void | (() => void)) => {
  const React = require('react');
  React.useEffect(() => { const cleanup = fn(); focusCleanup = typeof cleanup === 'function' ? cleanup : undefined; return cleanup; }, [fn]);
} }));

test('stays still until motion preference resolves and stops when screen blurs', async () => {
  let resolve!: (value: boolean) => void;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockImplementation(() => new Promise(done => { resolve = done; }));
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
  const view = render(<TreeWind width={300} height={360} rootY={300} crownHeight={200}><Text>Tree</Text></TreeWind>);
  expect(screen.queryByTestId('native-tree-wind-moving')).toBeNull();
  await act(async () => { await Promise.resolve(); });
  await act(async () => resolve(false));
  expect(screen.getByTestId('native-tree-wind-moving')).toBeTruthy();
  act(() => focusCleanup?.());
  expect(screen.queryByTestId('native-tree-wind-moving')).toBeNull();
  view.unmount();
  jest.restoreAllMocks();
});

test('uses the latest preference event and stops in background; listeners are removed', async () => {
  let resolve!: (value: boolean) => void;
  let changePreference!: (value: boolean) => void;
  let changeApp!: (value: 'active' | 'background') => void;
  const removePreference = jest.fn(); const removeApp = jest.fn();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockImplementation(() => new Promise(done => { resolve = done; }));
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_name, listener) => { changePreference = listener as (value: boolean) => void; return { remove: removePreference }; });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_name, listener) => { changeApp = listener as typeof changeApp; return { remove: removeApp }; });
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
  const view = render(<TreeWind width={300} height={360} rootY={300} crownHeight={200}><Text>Tree</Text></TreeWind>);
  await act(async () => { await Promise.resolve(); });
  act(() => changePreference(true));
  await act(async () => resolve(false));
  expect(screen.queryByTestId('native-tree-wind-moving')).toBeNull();
  act(() => changePreference(false));
  expect(screen.getByTestId('native-tree-wind-moving')).toBeTruthy();
  act(() => changeApp('background'));
  expect(screen.queryByTestId('native-tree-wind-moving')).toBeNull();
  view.unmount();
  expect(removePreference).toHaveBeenCalled(); expect(removeApp).toHaveBeenCalled();
  jest.restoreAllMocks();
});

test.each(['reject', 'throw'])('stays still when preference query fails by %s', async (failure) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockImplementation(() => { if (failure === 'throw') throw new Error('unavailable'); return Promise.reject(new Error('unavailable')); });
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  const view = render(<TreeWind width={300} height={360} rootY={300} crownHeight={200}><Text>Tree</Text></TreeWind>);
  await act(async () => { await Promise.resolve(); });
  expect(screen.queryByTestId('native-tree-wind-moving')).toBeNull();
  view.unmount(); jest.restoreAllMocks();
});
