/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import ActiveGrowthCanvas from './ActiveGrowthCanvas';
import { buildFocusGraph, focusGrowthFrame } from './active-growth-geometry';

jest.mock('@shopify/react-native-skia', () => {
  const React = require('react'); const { View } = require('react-native');
  const Host = ({ children }: { children: React.ReactNode }) => React.createElement(View, null, children);
  return { Canvas: Host, Group: Host, Oval: Host, Path: ({ path }: { path: string }) => React.createElement(View, { testID: 'growth-path', accessibilityLabel: path }) };
});

test('keeps the dashed progress leaf on the tip from empty pot to finished stem', () => {
  const view = render(<ActiveGrowthCanvas sessionId="x" progress={0} />);
  expect(screen.getAllByTestId('growth-path')).toHaveLength(3);
  expect(screen.getAllByTestId('growth-path')[0]).toHaveProp('accessibilityLabel', 'M0 0 Q-17 -33 42 -48 Q49 -3 0 0Z');
  view.rerender(<ActiveGrowthCanvas sessionId="x" progress={1} />);
  const frame = focusGrowthFrame(buildFocusGraph('x'), 1);
  expect(screen.getAllByTestId('growth-path')).toHaveLength(3 + frame.axis.length + frame.shoots.length + frame.leaves.length);
});
