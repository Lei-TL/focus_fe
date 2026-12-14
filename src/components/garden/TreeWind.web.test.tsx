import { act, render } from '@testing-library/react-native';
import TreeWind from './TreeWind.web';

test('uses the static tree when motion is reduced, hidden, or unsupported', () => {
  const preference = Object.assign(new EventTarget(), { matches: true });
  const context = { createImageData: () => ({ data: new Uint8ClampedArray(64 * 64 * 4) }), putImageData: jest.fn() };
  const page = Object.assign(new EventTarget(), {
    hidden: false, createElement: () => ({ getContext: () => context, toDataURL: () => 'data:image/png;base64,fixture' }),
  });
  const originalPage = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const browser = { matchMedia: jest.fn(() => preference), CSS: { supports: () => true }, SVGAnimateElement: class {} };
  const originals = Object.keys(browser).map(key => [key, Object.getOwnPropertyDescriptor(window, key)] as const);
  let mounted: ReturnType<typeof render> | undefined;
  try {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: page });
    for (const [key, value] of Object.entries(browser)) Object.defineProperty(window, key, { configurable: true, value });
    mounted = render(<TreeWind width={280} height={360} rootY={315} crownHeight={245}><div /></TreeWind>, { createNodeMock: () => ({}) });
    const isActive = () => JSON.stringify(mounted?.toJSON()).includes('"feDisplacementMap"');
    expect(isActive()).toBe(false);
    act(() => { preference.matches = false; preference.dispatchEvent(new Event('change')); });
    expect(isActive()).toBe(true);
    act(() => { page.hidden = true; page.dispatchEvent(new Event('visibilitychange')); });
    expect(isActive()).toBe(false);
    act(() => { page.hidden = false; page.dispatchEvent(new Event('visibilitychange')); });
    expect(isActive()).toBe(true);
    act(() => { preference.matches = true; preference.dispatchEvent(new Event('change')); });
    expect(isActive()).toBe(false);
    mounted.unmount();
    Object.defineProperty(window, 'SVGAnimateElement', { configurable: true, value: undefined });
    preference.matches = false;
    mounted = render(<TreeWind width={280} height={360} rootY={315} crownHeight={245}><div /></TreeWind>, { createNodeMock: () => ({}) });
    expect(isActive()).toBe(false);
  } finally {
    mounted?.unmount();
    if (originalPage) Object.defineProperty(globalThis, 'document', originalPage);
    else Reflect.deleteProperty(globalThis, 'document');
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(window, key, descriptor);
      else Reflect.deleteProperty(window, key);
    }
  }
});
