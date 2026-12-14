/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import SkiaTreePreview, { type SkiaTreePreviewProps } from './SkiaTreePreview';

let mockThrow = false;
let mockImportFail = false;
jest.mock('./SkiaTreeCanvas', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { __esModule: true, default: () => { if (mockThrow) throw new Error('render failed'); return React.createElement(Text, null, 'Native canvas'); } };
});
jest.mock('./native-skia-loader', () => ({ loadNativeCanvas: () => mockImportFail ? Promise.reject(new Error('module unavailable')) : Promise.resolve(require('./SkiaTreeCanvas').default) }), { virtual: true });
const props = { geometry: {}, identity: { seed: '1', month: '2026-11', rulesVersion: 1 }, color: '#287e9e', fallback: <Text>SVG fallback</Text> } as SkiaTreePreviewProps;
afterEach(() => { mockThrow = false; mockImportFail = false; });

test('loads the native canvas rather than showing the unsupported message', async () => {
  render(<SkiaTreePreview {...props} />);
  expect(await screen.findByText('Native canvas')).toBeTruthy();
});

test('returns to the SVG fallback when native canvas render fails', async () => {
  mockThrow = true;
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<SkiaTreePreview {...props} />);
  expect(await screen.findByText('SVG fallback')).toBeTruthy();
  errors.mockRestore();
  expect(screen.getByRole('alert', { name: 'Không thể vẽ cây leo. Đang hiển thị hình thay thế.' })).toBeTruthy();
});

test('returns to SVG when native module loading fails', async () => {
  mockImportFail = true;
  render(<SkiaTreePreview {...props} />);
  expect(await screen.findByText('SVG fallback')).toBeTruthy();
  expect(screen.getByRole('alert', { name: 'Không tải được cây leo. Đang hiển thị hình thay thế.' })).toBeTruthy();
});

test('announces only the failure when no fallback is available', async () => {
  mockImportFail = true;
  render(<SkiaTreePreview {...props} fallback={undefined} />);
  expect(await screen.findByRole('alert', { name: 'Không tải được cây leo.' })).toBeTruthy();
});
