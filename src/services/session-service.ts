import * as sessionsApi from '@/core/api/sessions';
import type {
  CurrentSession,
  EndSessionReason,
  EndedSessionDetail,
  RecordedEvents,
  SaveSessionNotesRequest,
  SessionDetail,
  SessionEventInput,
  SessionNotes,
  SessionRead,
} from '@/core/api/types';
import { rethrowSessionError } from '@/services/session-error';

export async function startFocusSession(
  workItemId: string,
  plannedSeconds: number,
  signal?: AbortSignal
): Promise<SessionDetail> {
  try {
    return await sessionsApi.startSession(workItemId, plannedSeconds, signal);
  } catch (error) {
    rethrowSessionError(error, 'start');
  }
}

export async function endFocusSession(
  sessionId: string,
  reason: EndSessionReason,
  signal?: AbortSignal
): Promise<EndedSessionDetail> {
  try {
    return await sessionsApi.endSession(sessionId, reason, signal);
  } catch (error) {
    rethrowSessionError(error, 'end');
  }
}

export async function getFocusSession(
  sessionId: string,
  signal?: AbortSignal
): Promise<SessionRead> {
  try {
    return await sessionsApi.getSession(sessionId, signal);
  } catch (error) {
    rethrowSessionError(error, 'detail');
  }
}

export async function saveSessionNotes(
  id: string,
  input: SaveSessionNotesRequest,
  signal?: AbortSignal
): Promise<SessionNotes> {
  try {
    return await sessionsApi.saveSessionNotes(id, input, signal);
  } catch (error) {
    rethrowSessionError(error, 'notes');
  }
}

export async function recordFocusSessionEvents(
  sessionId: string,
  events: SessionEventInput[],
  signal?: AbortSignal
): Promise<RecordedEvents> {
  try {
    return await sessionsApi.recordSessionEvents(sessionId, events, signal);
  } catch (error) {
    rethrowSessionError(error, 'events');
  }
}

export async function getCurrentFocusSession(
  signal?: AbortSignal
): Promise<CurrentSession | null> {
  try {
    return await sessionsApi.getCurrentSession(signal);
  } catch (error) {
    rethrowSessionError(error, 'current');
  }
}
