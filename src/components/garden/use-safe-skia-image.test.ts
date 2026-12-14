import { renderHook, waitFor } from '@testing-library/react-native';
import { loadData } from '@shopify/react-native-skia';
import { useSafeSkiaImage } from './use-safe-skia-image';

jest.mock('@shopify/react-native-skia', () => ({
  loadData: jest.fn(),
  Skia: { Image: { MakeImageFromEncoded: jest.fn() } },
}));
const mockLoad = loadData as jest.Mock;

beforeEach(() => mockLoad.mockReset());

it('returns a decoded image when loading succeeds', async () => {
  const image = { id: 'decoded' };
  mockLoad.mockResolvedValue(image);
  const { result } = renderHook(() => useSafeSkiaImage(1));
  await waitFor(() => expect(result.current.image).toBe(image));
  expect(result.current.failed).toBe(false);
});

it('prepares a texture only on decode and releases its copy on unmount', async () => {
  const original = { id: 'decoded', dispose: jest.fn() };
  const copy = { id: 'scaled', dispose: jest.fn() };
  const prepare = jest.fn().mockReturnValue(copy);
  mockLoad.mockResolvedValue(original);
  const hook = renderHook(() => useSafeSkiaImage(1, prepare));
  await waitFor(() => expect(hook.result.current.image).toBe(copy));
  hook.rerender({});
  expect(prepare).toHaveBeenCalledTimes(1);
  expect(prepare).toHaveBeenCalledWith(original);
  hook.unmount();
  expect(copy.dispose).toHaveBeenCalledTimes(1);
  expect(original.dispose).not.toHaveBeenCalled();
});

it.each(['fetch rejection', 'invalid image'])('reports %s without leaving an unhandled rejection', async (failure) => {
  if (failure === 'fetch rejection') mockLoad.mockRejectedValue(new Error('offline'));
  else mockLoad.mockResolvedValue(null);
  const { result } = renderHook(() => useSafeSkiaImage(1));
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.image).toBeNull();
});
