import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  LAST_DURATION_MINUTES_KEY,
  readLastDurationMinutes,
  saveLastDurationMinutes,
} from '@/services/duration-preference';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
};

beforeEach(() => {
  jest.clearAllMocks();
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
});

describe('duration preference', () => {
  test('reads the last started duration from its own key', async () => {
    storage.getItem.mockResolvedValue('35');

    await expect(readLastDurationMinutes()).resolves.toBe(35);
    expect(storage.getItem).toHaveBeenCalledWith(LAST_DURATION_MINUTES_KEY);
    expect(LAST_DURATION_MINUTES_KEY).toBe('focus.lastDurationMinutes');
  });

  test('clamps a stored value that falls outside the session range', async () => {
    storage.getItem.mockResolvedValueOnce('120');
    await expect(readLastDurationMinutes()).resolves.toBe(90);

    storage.getItem.mockResolvedValueOnce('5');
    await expect(readLastDurationMinutes()).resolves.toBe(15);
  });

  test('falls back when the stored value is missing or malformed', async () => {
    storage.getItem.mockResolvedValueOnce(null);
    await expect(readLastDurationMinutes()).resolves.toBeNull();

    storage.getItem.mockResolvedValueOnce('không phải số');
    await expect(readLastDurationMinutes()).resolves.toBeNull();

    storage.getItem.mockResolvedValueOnce('   ');
    await expect(readLastDurationMinutes()).resolves.toBeNull();
  });

  test('falls back when storage cannot be read', async () => {
    storage.getItem.mockRejectedValue(new Error('storage unavailable'));

    await expect(readLastDurationMinutes()).resolves.toBeNull();
  });

  test('writes the clamped duration under the documented key', async () => {
    await saveLastDurationMinutes(35);

    expect(storage.setItem).toHaveBeenCalledWith(LAST_DURATION_MINUTES_KEY, '35');
  });

  test('does not surface write failures', async () => {
    storage.setItem.mockRejectedValue(new Error('storage unavailable'));

    await expect(saveLastDurationMinutes(50)).resolves.toBeUndefined();
  });
});
