import type { PillTone } from '@/components/ui/Pill';
import type { IoniconName } from '@/components/ui/icons';
import type { WorkItemStatus, WorkItemType } from '@/core/api/types';

export const WORK_ITEM_TYPE_ICONS: Record<WorkItemType, IoniconName> = {
  Analysis: 'analytics-outline',
  Design: 'color-palette-outline',
  Coding: 'code-slash-outline',
  Testing: 'flask-outline',
  Debugging: 'bug-outline',
  CodeReview: 'eye-outline',
  Refactor: 'git-branch-outline',
  Documentation: 'document-text-outline',
  Learning: 'school-outline',
};

export function workItemTypeIcon(type: WorkItemType): IoniconName {
  return WORK_ITEM_TYPE_ICONS[type] ?? 'document-text-outline';
}

export function workItemStatusTone(status: WorkItemStatus): PillTone {
  switch (status) {
    case 'Open':
      return 'primary';
    case 'Done':
      return 'moss';
    default:
      return 'muted';
  }
}
