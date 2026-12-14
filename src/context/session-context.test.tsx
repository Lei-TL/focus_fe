import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, waitFor } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import type { SessionEventInput } from '@/core/api/types';
import {
  SessionProvider,
  useSession,
  useSessionClock,
  type SessionContextValue,
  type StartSessionInput,
} from '@/context/session-context';
import { SessionClientError } from '@/services/session-error';
import * as sessionService from '@/services/session-service';
import * as workItemsService from '@/services/work-items-service';
import * as sessionAlerts from '@/services/session-alerts';
import { computeSessionTiming, formatDuration } from '@/services/session-time';

let mockAuthStatus: 'signedIn' | 'signedOut' = 'signedIn';

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ status: mockAuthStatus }),
}));

jest.mock('@/services/session-service', () => ({
  startFocusSession: jest.fn(),
  endFocusSession: jest.fn(),
  getCurrentFocusSession: jest.fn(),
  getFocusSession: jest.fn(),
  recordFocusSessionEvents: jest.fn(),
}));

jest.mock('@/services/work-items-service', () => ({
  getWorkItemDetail: jest.fn(),
}));

// The session-end cue is fully delegated to the alerts service; the provider
// test only checks that it is driven by lifecycle transitions, never the native
// notification API itself.
jest.mock('@/services/session-alerts', () => ({
  setupSessionAlerts: jest.fn().mockResolvedValue(undefined),
  scheduleSessionEndAlert: jest.fn().mockResolvedValue(undefined),
  cancelSessionEndAlert: jest.fn().mockResolvedValue(undefined),
  subscribeSessionAlertNavigation: jest.fn(() => jest.fn()),
}));

const startMock = sessionService.startFocusSession as jest.Mock;
const endMock = sessionService.endFocusSession as jest.Mock;
const currentMock = sessionService.getCurrentFocusSession as jest.Mock;
const detailMock = sessionService.getFocusSession as jest.Mock;
const recordMock = sessionService.recordFocusSessionEvents as jest.Mock;
const workItemDetailMock = workItemsService.getWorkItemDetail as jest.Mock;
const scheduleAlertMock = sessionAlerts.scheduleSessionEndAlert as jest.Mock;
const cancelAlertMock = sessionAlerts.cancelSessionEndAlert as jest.Mock;

const started = {
  sessionId: 's1',
  workItemId: 'w1',
  serverStartTime: '2026-10-20T01:00:00.000Z',
  plannedSeconds: 3000,
  status: 'Active' as const,
};

const ended = {
  sessionId: 's1',
  workItemId: 'w1',
  serverStartTime: '2026-10-20T01:00:00.000Z',
  serverEndTime: '2026-10-20T01:03:05.000Z',
  plannedSeconds: 3000,
  grossSeconds: 185,
  status: 'Completed' as const,
};

const input: StartSessionInput = {
  workItemId: 'w1',
  workItemTitle: 'Việc chính',
  plannedSeconds: 3000,
};

let captured: SessionContextValue | null = null;

function Probe() {
  const value = useSession();

  useEffect(() => {
    captured = value;
  });

  return <Text testID="kind">{value.state.kind}</Text>;
}

function renderProvider() {
  return render(
    <SessionProvider>
      <Probe />
    </SessionProvider>
  );
}

function ElapsedTime() {
  const { state } = useSession();
  const now = useSessionClock();
  if (state.kind !== 'active') return null;
  const { elapsedSeconds } = computeSessionTiming(state.session, now);
  return <Text>{formatDuration(elapsedSeconds)}</Text>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthStatus = 'signedIn';
  captured = null;
  // Mounting the provider asks "is there a session?" once; default answer is no.
  currentMock.mockResolvedValue(null);
  workItemDetailMock.mockResolvedValue({ id: 'w1', title: 'Việc chính' });
});

describe('SessionProvider', () => {
  test('retains persisted scoring fields when a session ends', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockResolvedValue({ ...ended, effectiveSeconds: 123, qualityScore: 0.8,
      creditedSeconds: 0, growthDelta: 0, scoringStatus: 'Scored', scoringFlags: ['IncompleteHeartbeat'] });
    renderProvider();
    await act(async () => { await captured?.start(input); });
    await act(async () => { await captured?.end('Completed'); });
    expect(captured?.state).toMatchObject({ kind: 'result', result: {
      effectiveSeconds: 123, qualityScore: 0.8, creditedSeconds: 0,
      growthDelta: 0, scoringStatus: 'Scored', scoringFlags: ['IncompleteHeartbeat'],
    } });
  });
  test('stores the active session returned by the server', async () => {
    startMock.mockResolvedValue(started);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });

    expect(captured?.state).toMatchObject({
      kind: 'active',
      session: {
        sessionId: 's1',
        workItemId: 'w1',
        workItemTitle: 'Việc chính',
        plannedSeconds: 3000,
      },
    });
    expect(startMock).toHaveBeenCalledWith('w1', 3000);
  });

  test('sends only one start request on a double press', async () => {
    let release: (value: unknown) => void = () => undefined;
    startMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );

    renderProvider();
    await act(async () => {
      const first = captured?.start(input);
      const second = captured?.start(input);
      expect(startMock).toHaveBeenCalledTimes(1);
      release(started);
      await Promise.all([first, second]);
    });

    expect(captured?.state.kind).toBe('active');
  });

  test('sends only one end request when both buttons are pressed', async () => {
    startMock.mockResolvedValue(started);
    let release: (value: unknown) => void = () => undefined;
    endMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });

    await act(async () => {
      const first = captured?.end('Completed');
      const second = captured?.end('Cancelled');
      await waitFor(() => expect(endMock).toHaveBeenCalledTimes(1));
      expect(endMock).toHaveBeenCalledWith('s1', 'Completed');
      release(ended);
      await Promise.all([first, second]);
    });

    expect(captured?.state).toMatchObject({
      kind: 'result',
      result: { status: 'Completed', grossSeconds: 185 },
    });
  });

  test('does not end again once the result is already stored', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockResolvedValue(ended);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
      await captured?.end('Completed');
    });
    await act(async () => {
      await captured?.end('Cancelled');
    });

    expect(endMock).toHaveBeenCalledTimes(1);
  });

  test('shows the stored result when end returns 404 for an already closed session', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockRejectedValue(
      new SessionClientError({ code: 'notFound', message: 'not found' })
    );
    detailMock.mockResolvedValue({
      ...ended,
      status: 'Completed',
      grossSeconds: 125,
      effectiveSeconds: 100,
      qualityScore: 0.6,
      growthDelta: 50,
      creditedSeconds: 100,
      scoringStatus: 'Scored',
      scoringFlags: ['IncompleteHeartbeat'],
    });

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await captured?.end('Completed');
    });

    expect(detailMock).toHaveBeenCalledWith('s1');
    expect(captured?.state).toMatchObject({
      kind: 'result',
      result: { grossSeconds: 125, status: 'Completed', effectiveSeconds: 100,
        qualityScore: 0.6, growthDelta: 50, creditedSeconds: 100,
        scoringStatus: 'Scored', scoringFlags: ['IncompleteHeartbeat'] },
    });
  });

  test('keeps the active session when end fails with a network error', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockRejectedValue(
      new SessionClientError({ code: 'network', message: 'network' })
    );

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });

    await expect(
      act(async () => {
        await captured?.end('Completed');
      })
    ).rejects.toMatchObject({ code: 'network' });

    expect(captured?.state.kind).toBe('active');
  });

  test('resumes the active session using serverNow as the clock anchor', async () => {
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(Date.parse('2026-10-20T01:04:30.000Z'));
    currentMock.mockResolvedValue({
      sessionId: 's1',
      workItemId: 'w1',
      status: 'Active',
      serverStartTime: '2026-10-20T01:00:00.000Z',
      plannedSeconds: 1800,
      serverNow: '2026-10-20T01:05:00.000Z',
    });

    try {
      renderProvider();
      await act(async () => {
        await captured?.resume('s1', 'Việc chính');
      });

      expect(captured?.state).toMatchObject({
        kind: 'active',
        session: { sessionId: 's1', plannedSeconds: 1800, workItemTitle: 'Việc chính' },
      });
      const resumed = captured?.state;
      // serverNow (01:05) minus device now (01:04:30). Anchoring on
      // serverStartTime instead would give -270000 and restart/reset the clock.
      expect(resumed?.kind === 'active' ? resumed.session.clockOffsetMs : null).toBe(30_000);
    } finally {
      nowSpy.mockRestore();
    }
  });

  test('drops a session the server no longer has instead of staying stuck', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockRejectedValue(new SessionClientError({ code: 'notFound', message: 'not found' }));
    detailMock.mockRejectedValue(
      new SessionClientError({ code: 'notFound', message: 'not found' })
    );

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await captured?.end('Completed');
    });

    expect(detailMock).toHaveBeenCalledWith('s1');
    expect(captured?.state).toMatchObject({ kind: 'missing', sessionId: 's1' });

    await act(async () => {
      captured?.dismissResult();
    });
    expect(captured?.state.kind).toBe('idle');
  });

  test('keeps the active session when the follow-up read fails for another reason', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockRejectedValue(new SessionClientError({ code: 'notFound', message: 'not found' }));
    detailMock.mockRejectedValue(new SessionClientError({ code: 'network', message: 'network' }));

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });

    await expect(
      act(async () => {
        await captured?.end('Completed');
      })
    ).rejects.toMatchObject({ code: 'notFound' });

    expect(captured?.state.kind).toBe('active');
  });

  test('keeps the active session when the follow-up read still says Active', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockRejectedValue(new SessionClientError({ code: 'notFound', message: 'not found' }));
    detailMock.mockResolvedValue({
      ...started,
      grossSeconds: null,
      serverEndTime: null,
    });

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });

    await expect(
      act(async () => {
        await captured?.end('Completed');
      })
    ).rejects.toMatchObject({ code: 'notFound' });

    expect(captured?.state.kind).toBe('active');
  });

  test('clears the session when the auth state leaves signedIn', async () => {
    startMock.mockResolvedValue(started);

    const view = renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    expect(captured?.state.kind).toBe('active');

    mockAuthStatus = 'signedOut';
    view.rerender(
      <SessionProvider>
        <Probe />
      </SessionProvider>
    );

    await waitFor(() => expect(captured?.state.kind).toBe('idle'));
  });
});

describe('SessionProvider event stream', () => {
  const base = Date.parse('2026-10-21T02:00:00.000Z');

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(base);
    recordMock.mockImplementation(async (_id: string, events: unknown[]) => ({
      receivedCount: events.length,
      insertedCount: events.length,
      duplicateCount: 0,
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('pause expiry', () => {
    const addListener = AppState.addEventListener as unknown as jest.Mock;
    const originalListener = addListener.getMockImplementation();
    const originalState = AppState.currentState;
    const listeners = new Set<(state: AppStateStatus) => void>();
    const pauseKey = 'focus.session.pause.v1:s1';

    beforeEach(() => {
      AppState.currentState = 'active';
      addListener.mockImplementation((_event, handler) => {
        listeners.add(handler);
        return { remove: () => listeners.delete(handler) };
      });
      currentMock.mockResolvedValue({ ...started, serverNow: started.serverStartTime });
    });

    afterEach(async () => {
      AppState.currentState = originalState;
      addListener.mockImplementation(originalListener);
      listeners.clear();
      await AsyncStorage.removeItem(pauseKey);
    });

    async function mountSession(secondsAlreadyPaused?: number) {
      if (secondsAlreadyPaused !== undefined) {
        await AsyncStorage.setItem(pauseKey, JSON.stringify({
          isPaused: true,
          pausedAtMs: base - secondsAlreadyPaused * 1000,
          accumulatedPausedMs: 0,
        }));
      }
      renderProvider();
      await act(async () => {});
      expect(captured?.state.kind).toBe('active');
    }

    async function moveTo(state: AppStateStatus) {
      await act(async () => {
        AppState.currentState = state;
        listeners.forEach((listener) => listener(state));
      });
    }

    async function advance(seconds: number) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(seconds * 1000);
      });
    }

    function timeline() {
      return recordMock.mock.calls.flatMap(([, batch]) =>
        (batch as SessionEventInput[]).map(({ type, clientTs }) =>
          `${type}@${(Date.parse(clientTs) - base) / 1000}`
        )
      );
    }

    test('keeps only the ten foreground heartbeats in the 783-second session', async () => {
      await mountSession();
      await advance(301);
      act(() => captured?.pause());
      await advance(1);
      await moveTo('background');
      await advance(299);
      expect(captured?.pauseState.isPaused).toBe(false);
      await advance(181);
      await moveTo('active');
      await advance(1);
      expect(timeline()).toEqual([
        'Heartbeat@30', 'Heartbeat@60', 'Heartbeat@90', 'Heartbeat@120', 'Heartbeat@150',
        'Heartbeat@180', 'Heartbeat@210', 'Heartbeat@240', 'Heartbeat@270', 'Heartbeat@300',
        'Paused@301', 'Background@302', 'Resumed@601', 'Foreground@782',
      ]);
      await advance(60);
      expect(timeline().slice(14)).toEqual(['Heartbeat@812', 'Heartbeat@842']);
    });

    test('restoring an expired pause in the background waits for active before the first tick', async () => {
      AppState.currentState = 'background';
      await mountSession(302);
      await advance(61);
      expect(timeline()).toEqual(['Resumed@0']);
      await moveTo('active');
      await advance(61);
      expect(timeline()).toEqual(['Resumed@0', 'Foreground@61', 'Heartbeat@91', 'Heartbeat@121']);
    });

    test('returns early without ending the pause and restarts the cadence at expiry', async () => {
      await mountSession();
      act(() => captured?.pause());
      await moveTo('background');
      await advance(10);
      await moveTo('active');
      await advance(61);
      expect(captured?.pauseState.isPaused).toBe(true);
      expect(timeline()).toEqual(['Paused@0', 'Background@0', 'Foreground@10']);
      await advance(290);
      expect(timeline()).toEqual([
        'Paused@0', 'Background@0', 'Foreground@10', 'Resumed@300', 'Heartbeat@330', 'Heartbeat@360',
      ]);
    });

    test('resumes once on return when background timers were suspended', async () => {
      await mountSession();
      act(() => captured?.pause());
      await moveTo('background');
      jest.setSystemTime(base + 331_000);
      await moveTo('active');
      await advance(61);
      expect(timeline()).toEqual([
        'Paused@0', 'Background@0', 'Foreground@331', 'Resumed@331', 'Heartbeat@361', 'Heartbeat@391',
      ]);
    });

    test('restores remaining pause time and ignores an iOS inactive transition', async () => {
      await mountSession(5);
      await advance(61);
      expect(captured?.pauseState.isPaused).toBe(true);
      expect(timeline()).toEqual([]);
      await moveTo('inactive');
      await advance(265);
      await moveTo('active');
      await advance(30);
      expect(timeline()).toEqual(['Resumed@295', 'Heartbeat@325', 'Heartbeat@355']);
    });
  });

  test('resumeDoesNotCreateSecondSession even if another screen requests a start', async () => {
    currentMock.mockResolvedValue({ ...started, serverNow: '2026-10-20T01:32:24.000Z' });
    renderProvider();
    await act(async () => {});
    expect(captured?.state).toMatchObject({ kind: 'active', session: { sessionId: 's1' } });
    await act(async () => { await captured?.start({ ...input, workItemId: 'w2' }); });
    expect(startMock).not.toHaveBeenCalled();
    expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    expect(captured?.state).toMatchObject({ kind: 'active', session: { sessionId: 's1', workItemId: 'w1' } });
  });

  test('elapsedSurvivesBackground with one shared display clock and one alert', async () => {
    const addListener = AppState.addEventListener as unknown as jest.Mock;
    const original = addListener.getMockImplementation();
    const listeners: ((value: string) => void)[] = [];
    addListener.mockImplementation((_event, handler) => {
      listeners.push(handler);
      return { remove: jest.fn() };
    });
    const setSpy = jest.spyOn(globalThis, 'setInterval');
    const clearSpy = jest.spyOn(globalThis, 'clearInterval');
    currentMock.mockResolvedValue({ ...started, serverNow: '2026-10-20T01:32:18.000Z' });
    try {
      const view = render(
        <SessionProvider>
          <Probe />
          <ElapsedTime />
          <ElapsedTime />
        </SessionProvider>
      );
      await act(async () => {});
      expect(view.getAllByText('32:18')).toHaveLength(2);
      expect(setSpy.mock.calls.filter(([, delay]) => delay === 1000)).toHaveLength(1);
      act(() => { listeners.forEach(listener => listener('background')); });
      // A sleeping phone skips interval callbacks. Foreground re-reads the anchor
      // immediately, even if the current-session refresh fails.
      jest.setSystemTime(base + 6000);
      currentMock.mockRejectedValueOnce(new Error('offline'));
      await act(async () => { listeners.forEach(listener => listener('active')); });
      expect(view.getAllByText('32:24')).toHaveLength(2);
      await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
      expect(view.getAllByText('32:25')).toHaveLength(2);
      expect(captured?.state).toMatchObject({ kind: 'active', session: {
        sessionId: 's1', serverStartTime: started.serverStartTime,
      } });
      expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
      expect(startMock).not.toHaveBeenCalled();
      expect(endMock).not.toHaveBeenCalled();
      view.unmount();
      setSpy.mock.calls.forEach(([, delay], i) => {
        if (delay === 1000) expect(clearSpy).toHaveBeenCalledWith(setSpy.mock.results[i].value);
      });
    } finally {
      setSpy.mockRestore();
      clearSpy.mockRestore();
      addListener.mockImplementation(original);
    }
  });

  test('flushes queued events before calling end', async () => {
    const order: string[] = [];
    startMock.mockResolvedValue(started);
    recordMock.mockImplementation(async () => {
      order.push('events');
      return { receivedCount: 1, insertedCount: 1, duplicateCount: 0 };
    });
    endMock.mockImplementation(async () => {
      order.push('end');
      return ended;
    });

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    // The heartbeat is queued but its coalescing timer has not fired yet.
    expect(recordMock).not.toHaveBeenCalled();

    await act(async () => {
      await captured?.end('Completed');
    });

    expect(recordMock).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['events', 'end']);
    expect(captured?.state.kind).toBe('result');
  });

  test('keeps a single heartbeat per session across re-renders', async () => {
    startMock.mockResolvedValue(started);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(91_000);
    });

    // Three 30s ticks, each flushed once. A duplicated interval would send six.
    expect(recordMock).toHaveBeenCalledTimes(3);
    expect(captured?.events.sent).toBe(3);
  });

  test('surfaces a closed session (409) as stopped evidence', async () => {
    startMock.mockResolvedValue(started);
    recordMock.mockRejectedValue(
      new SessionClientError({ code: 'conflict', message: 'closed' })
    );

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(31_000);
    });

    expect(captured?.events.stoppedReason).toBe('closed');
    expect(captured?.events.pending).toBe(0);
    expect(captured?.state.kind).toBe('active');
  });

  test('stops the emitter and removes the AppState listener on sign out', async () => {
    const remove = jest.fn();
    const addSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockReturnValue({ remove } as never);
    startMock.mockResolvedValue(started);

    try {
      const view = renderProvider();
      await act(async () => {
        await captured?.start(input);
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(31_000);
      });
      expect(recordMock).toHaveBeenCalledTimes(1);

      mockAuthStatus = 'signedOut';
      view.rerender(
        <SessionProvider>
          <Probe />
        </SessionProvider>
      );

      expect(remove).toHaveBeenCalled();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(120_000);
      });
      expect(recordMock).toHaveBeenCalledTimes(1);
    } finally {
      addSpy.mockRestore();
    }
  });
});

describe('SessionProvider session-end alerts', () => {
  // The preceding "event stream" describe spies AppState.addEventListener and
  // restores it, which leaves the mock returning undefined for later tests; the
  // provider's foreground effect and the events hook then throw on unmount. Keep
  // AppState returning a subscription for the duration of this describe.
  let appStateSpy: jest.SpyInstance;
  beforeEach(() => {
    appStateSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);
  });
  afterEach(() => {
    appStateSpy.mockRestore();
  });

  test('schedules a session-end alert aligned to the active anchor on start', async () => {
    startMock.mockResolvedValue(started);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });

    expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    const arg = scheduleAlertMock.mock.calls[0][0] as {
      sessionId: string;
      plannedEndMs: number;
      workItemTitle: string;
    };
    expect(arg.sessionId).toBe('s1');
    expect(arg.workItemTitle).toBe('Việc chính');
    const active = captured?.state;
    const expectedEnd =
      active?.kind === 'active'
        ? Date.parse(active.session.serverStartTime) +
          active.session.plannedSeconds * 1000 -
          active.session.clockOffsetMs
        : NaN;
    expect(arg.plannedEndMs).toBe(expectedEnd);
  });

  test('cancels the alert once the session ends', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockResolvedValue(ended);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await captured?.end('Completed');
    });

    expect(cancelAlertMock).toHaveBeenCalledTimes(1);
  });

  test('reschedules the alert when an active session is restored on boot', async () => {
    currentMock.mockResolvedValue({
      sessionId: 's1',
      workItemId: 'w1',
      status: 'Active',
      serverStartTime: '2026-10-20T01:00:00.000Z',
      plannedSeconds: 3000,
      serverNow: '2026-10-20T01:02:00.000Z',
    });

    renderProvider();

    await waitFor(() => expect(scheduleAlertMock).toHaveBeenCalled());
    expect(scheduleAlertMock.mock.calls[0][0]).toMatchObject({ sessionId: 's1' });
  });

  test('arms the restored alert at the absolute planned end, not at now plus the duration', async () => {
    const deviceNow = Date.parse('2026-10-20T01:10:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(deviceNow);
    currentMock.mockResolvedValue({
      sessionId: 's1',
      workItemId: 'w1',
      status: 'Active',
      serverStartTime: '2026-10-20T01:00:00.000Z',
      plannedSeconds: 3000,
      serverNow: '2026-10-20T01:12:00.000Z',
    });

    try {
      renderProvider();
      await waitFor(() => expect(scheduleAlertMock).toHaveBeenCalled());

      const arg = scheduleAlertMock.mock.calls[0][0] as { sessionId: string; plannedEndMs: number };
      // The server anchored the session at 01:00 for 50 minutes (ends 01:50
      // server time) and its clock runs 120s ahead of this device, so the cue
      // belongs at 01:48 on the device clock.
      expect(arg.sessionId).toBe('s1');
      expect(arg.plannedEndMs).toBe(Date.parse('2026-10-20T01:48:00.000Z'));
      // Rebasing the restore on the device clock would have armed it 12 minutes
      // late, after the session had already run out.
      expect(arg.plannedEndMs).not.toBe(deviceNow + 3000 * 1000);
    } finally {
      nowSpy.mockRestore();
    }
  });

  test('does not re-arm the alert when a later check only refreshes the clock offset', async () => {
    startMock.mockResolvedValue(started);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    expect(scheduleAlertMock).toHaveBeenCalledTimes(1);

    // The next foreground check answers with the same session but a fresh
    // serverNow, so only the clock offset sample changes.
    currentMock.mockResolvedValue({
      sessionId: 's1',
      workItemId: 'w1',
      status: 'Active',
      serverStartTime: '2026-10-20T01:00:00.000Z',
      plannedSeconds: 3000,
      serverNow: '2026-10-20T03:33:07.000Z',
    });
    await act(async () => {
      await captured?.checkCurrent({ force: true });
    });

    const refreshed = captured?.state;
    expect(refreshed?.kind).toBe('active');
    expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    expect(cancelAlertMock).not.toHaveBeenCalled();
  });

  test('cancels the alert when the server no longer has the session', async () => {
    startMock.mockResolvedValue(started);
    const gone = new SessionClientError({ code: 'notFound', message: 'gone' });
    endMock.mockRejectedValue(gone);
    detailMock.mockRejectedValue(gone);

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await captured?.end('Completed');
    });

    expect(captured?.state.kind).toBe('missing');
    expect(cancelAlertMock).toHaveBeenCalledTimes(1);
  });

  test('cancels the alert when the end call reports the session already closed', async () => {
    startMock.mockResolvedValue(started);
    endMock.mockRejectedValue(new SessionClientError({ code: 'conflict', message: 'closed' }));
    detailMock.mockResolvedValue({ ...ended, status: 'Cancelled', grossSeconds: 90 });

    renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    await act(async () => {
      await captured?.end('Completed');
    });

    expect(captured?.state).toMatchObject({
      kind: 'result',
      result: { status: 'Cancelled' },
    });
    expect(cancelAlertMock).toHaveBeenCalledTimes(1);
  });

  test('cancels the alert when an event post reports the session already closed', async () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(Date.parse('2026-10-21T02:00:00.000Z'));
      startMock.mockResolvedValue(started);
      recordMock.mockRejectedValue(
        new SessionClientError({ code: 'conflict', message: 'closed' })
      );
      detailMock.mockResolvedValue({ ...ended, status: 'Completed', grossSeconds: 120 });

      renderProvider();
      await act(async () => {
        await captured?.start(input);
      });
      expect(scheduleAlertMock).toHaveBeenCalledTimes(1);

      // The first heartbeat reaches the server after the session was closed.
      await act(async () => {
        await jest.advanceTimersByTimeAsync(31_000);
      });

      expect(captured?.events.stoppedReason).toBe('closed');
      expect(captured?.state.kind).toBe('result');
      expect(cancelAlertMock).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test('cancels the alert when the signed-in account tears the session down', async () => {
    startMock.mockResolvedValue(started);

    const view = renderProvider();
    await act(async () => {
      await captured?.start(input);
    });
    expect(scheduleAlertMock).toHaveBeenCalledTimes(1);

    mockAuthStatus = 'signedOut';
    view.rerender(
      <SessionProvider>
        <Probe />
      </SessionProvider>
    );

    await waitFor(() => expect(captured?.state.kind).toBe('idle'));
    // Sign-out unmounts this provider without ever moving the state away from
    // `active`, so the alert has to go with the instance that armed it.
    expect(cancelAlertMock).toHaveBeenCalledTimes(1);
  });
});
