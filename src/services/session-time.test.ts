import {
  SESSION_DURATION_PRESETS,
  clampSessionMinutes,
  computeSessionTiming,
  estimateClockOffset,
  formatDuration,
  formatPlannedEnd,
  formatSessionStatus,
  formatSessionTimer,
  minutesToPlannedSeconds,
  parseSessionMinutes,
} from '@/services/session-time';
import type { SessionStatus } from '@/core/api/types';

const SERVER_START = '2026-10-20T01:00:00.000Z';
const START_MS = Date.parse(SERVER_START);

describe('clampSessionMinutes', () => {
  test('keeps values inside 15-90 and falls back to 50', () => {
    expect(clampSessionMinutes(5)).toBe(15);
    expect(clampSessionMinutes(120)).toBe(90);
    expect(clampSessionMinutes(45)).toBe(45);
    expect(clampSessionMinutes(null)).toBe(50);
    expect(clampSessionMinutes(undefined)).toBe(50);
  });

  test('offers the three preset durations', () => {
    expect(SESSION_DURATION_PRESETS).toEqual([25, 50, 90]);
  });

  test('converts minutes to planned seconds', () => {
    expect(minutesToPlannedSeconds(50)).toBe(3000);
    expect(minutesToPlannedSeconds(1)).toBe(900);
  });
});

describe('parseSessionMinutes', () => {
  test.each([15, 25, 37, 50, 90])('accepts %i whole minutes', (minutes) => {
    expect(parseSessionMinutes(String(minutes))).toBe(minutes);
  });

  test.each(['', ' ', '14', '91', '150', '15.5', '5e1', '25 phút', '-25'])(
    'rejects %j without silently rounding or clamping',
    (value) => expect(parseSessionMinutes(value)).toBeNull()
  );
});

describe('estimateClockOffset', () => {
  test('is zero when the device clock matches the server', () => {
    expect(estimateClockOffset(SERVER_START, START_MS)).toBe(0);
  });

  test('is negative when the device clock runs ahead of the server', () => {
    expect(estimateClockOffset(SERVER_START, START_MS + 30_000)).toBe(-30_000);
  });

  test('is positive when the device clock runs behind the server', () => {
    expect(estimateClockOffset(SERVER_START, START_MS - 10_000)).toBe(10_000);
  });
});

describe('computeSessionTiming', () => {
  test('computes remaining time from the server anchor with a skewed device clock', () => {
    const receivedAtDeviceMs = START_MS + 30_000;
    const offset = estimateClockOffset(SERVER_START, receivedAtDeviceMs);
    const anchor = { serverStartTime: SERVER_START, plannedSeconds: 900, clockOffsetMs: offset };

    expect(computeSessionTiming(anchor, receivedAtDeviceMs)).toMatchObject({
      elapsedSeconds: 0,
      remainingSeconds: 900,
      overtimeSeconds: 0,
      isOvertime: false,
    });

    expect(computeSessionTiming(anchor, receivedAtDeviceMs + 60_000)).toMatchObject({
      elapsedSeconds: 60,
      remainingSeconds: 840,
    });

    expect(computeSessionTiming(anchor, receivedAtDeviceMs + 900_000)).toMatchObject({
      elapsedSeconds: 900,
      remainingSeconds: 0,
      isOvertime: false,
    });
  });

  test('reports overtime after the planned duration', () => {
    const anchor = { serverStartTime: SERVER_START, plannedSeconds: 900, clockOffsetMs: 0 };

    expect(computeSessionTiming(anchor, START_MS + 905_000)).toMatchObject({
      elapsedSeconds: 905,
      remainingSeconds: 0,
      overtimeSeconds: 5,
      isOvertime: true,
    });
  });

  test('never reports negative elapsed time before the server start', () => {
    const anchor = { serverStartTime: SERVER_START, plannedSeconds: 900, clockOffsetMs: 0 };

    expect(computeSessionTiming(anchor, START_MS - 5_000)).toMatchObject({
      elapsedSeconds: 0,
      remainingSeconds: 900,
    });
  });

  test('subtracts paused seconds without going negative or breaking on NaN', () => {
    const anchor = { serverStartTime: SERVER_START, plannedSeconds: 900, clockOffsetMs: 0 };

    expect(computeSessionTiming(anchor, START_MS + 300_000, 120)).toMatchObject({
      elapsedSeconds: 180,
      remainingSeconds: 720,
      overtimeSeconds: 0,
      isOvertime: false,
    });
    expect(computeSessionTiming(anchor, START_MS + 60_000, 120)).toMatchObject({
      elapsedSeconds: 0,
      remainingSeconds: 900,
    });
    expect(computeSessionTiming(anchor, START_MS + 60_000, Number.NaN)).toMatchObject({
      elapsedSeconds: 60,
      remainingSeconds: 840,
    });
  });
});

describe('formatDuration', () => {
  test('formats minutes and seconds', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3720)).toBe('62:00');
    expect(formatDuration(-4)).toBe('00:00');
  });

  test('prefixes overtime with a plus sign', () => {
    const anchor = { serverStartTime: SERVER_START, plannedSeconds: 60, clockOffsetMs: 0 };
    const timing = computeSessionTiming(anchor, START_MS + 125_000);

    expect(formatSessionTimer(timing)).toBe('+01:05');
    expect(formatSessionTimer(computeSessionTiming(anchor, START_MS + 30_000))).toBe('00:30');
  });
});

describe('formatPlannedEnd', () => {
  test('formats the local clock time after the chosen minutes', () => {
    expect(formatPlannedEnd(new Date(2026, 9, 20, 14, 5), 50)).toBe('14:55');
  });

  test('wraps past midnight', () => {
    expect(formatPlannedEnd(new Date(2026, 9, 20, 23, 30), 45)).toBe('00:15');
  });
});

describe('formatSessionStatus', () => {
  test('labels the known statuses', () => {
    expect(formatSessionStatus('Active')).toBe('Đang chạy');
    expect(formatSessionStatus('Completed')).toBe('Hoàn thành');
    expect(formatSessionStatus('Cancelled')).toBe('Đã hủy');
  });

  test('does not present an unknown status as a running session', () => {
    // A newer backend status must not be shown as "Đang chạy".
    expect(formatSessionStatus('Paused' as SessionStatus)).toBe('Không xác định');
  });
});
