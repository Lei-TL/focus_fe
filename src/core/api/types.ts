import type { components, paths } from '@/core/api/generated/schema';

export type TokenPair = components['schemas']['TokenPair'];
export type UserProfile = components['schemas']['UserProfile'];
export type LoginRequest = components['schemas']['LoginRequest'];
export type RegisterRequest = components['schemas']['RegisterRequest'];
export type RefreshRequest = components['schemas']['RefreshRequest'];

export type WorkItem = components['schemas']['WorkItemDetail'];
export type WorkItemDetail = components['schemas']['WorkItemDetail'];
export type WorkItemDetailWithLinks = components['schemas']['WorkItemDetailWithLinks'];
export type WorkItemsPage = components['schemas']['PagedResultOfWorkItemDetail'];
export type WorkItemDevContext = components['schemas']['WorkItemDevContext'];
export type WorkItemDevContextInput = components['schemas']['WorkItemDevContextInput'];
export type ListWorkItemsQuery = NonNullable<paths['/work-items']['get']['parameters']['query']>;
export type CreateWorkItemRequest = components['schemas']['CreateWorkItemRequest'];
export type UpdateWorkItemRequest = components['schemas']['UpdateWorkItemRequest'];
export type ChangeStatusRequest = components['schemas']['ChangeStatusRequest'];
export type AddDependencyRequest = components['schemas']['AddDependencyRequest'];
export type DependencyDetail = components['schemas']['DependencyDetail'];

export type WorkItemStatus = WorkItemDetail['status'];
export type WorkItemType = WorkItemDetail['type'];
export type WorkItemComplexity = WorkItemDetail['complexity'];

export type SessionDetail = components['schemas']['SessionDetail'];
export type SessionRead = components['schemas']['SessionRead'];
export type SessionScoringData = Partial<Pick<SessionRead,
  'effectiveSeconds' | 'qualityScore' | 'growthDelta' | 'creditedSeconds' | 'scoringStatus' | 'scoringFlags'
>>;
export type CurrentSession = components['schemas']['CurrentSession'];
export type EndedSessionDetail = components['schemas']['EndedSessionDetail'];
export type StartSessionRequest = components['schemas']['StartSessionRequest'];
export type EndSessionRequest = components['schemas']['EndSessionRequest'];
export type SessionStatus = SessionDetail['status'];
export type EndSessionReason = EndSessionRequest['reason'];
export type SessionEventInput = components['schemas']['SessionEventInput'];
export type RecordSessionEventsRequest = components['schemas']['RecordSessionEventsRequest'];
export type RecordedEvents = components['schemas']['RecordedEvents'];

export type SessionNotes = components['schemas']['SessionNotes'];
export type SaveSessionNotesRequest = components['schemas']['SaveSessionNotesRequest'];
export type SessionHistoryQuery = NonNullable<paths['/sessions']['get']['parameters']['query']>;
export type SessionHistory = components['schemas']['SessionHistoryPage'];
export type SessionHistoryItem = components['schemas']['SessionHistoryItem'];
export type WeeklyStats = components['schemas']['WeeklyStats'];
