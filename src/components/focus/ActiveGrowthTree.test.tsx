/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import ActiveGrowthTree from './ActiveGrowthTree';

let mockFail = false;
jest.mock('./active-growth-loader', () => ({ loadActiveGrowthCanvas: () => mockFail ? Promise.reject(new Error('not available')) : Promise.resolve(({ progress }: { progress: number }) => require('react').createElement(require('react-native').Text, null, `Tiến độ ${progress}`)) }), { virtual: true });
afterEach(() => { mockFail = false; });

test('shows the current progress directly on initial mount and on correction', async () => {
  const view = render(<ActiveGrowthTree sessionId="one" progress={0.75} fallback={<Text>SVG</Text>} />);
  expect(await screen.findByText('Tiến độ 0.75')).toBeTruthy();
  view.rerender(<ActiveGrowthTree sessionId="one" progress={0.25} fallback={<Text>SVG</Text>} />);
  expect(screen.getByText('Tiến độ 0.25')).toBeTruthy();
});

test('uses existing SVG illustration when the renderer is unavailable', async () => {
  mockFail = true;
  render(<ActiveGrowthTree sessionId="one" progress={0.5} fallback={<Text>SVG</Text>} />);
  expect(await screen.findByText('SVG')).toBeTruthy();
});
