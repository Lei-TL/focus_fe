export type GardenLevel = 0 | 1 | 2 | 3;

export type GardenDay = {
  day: number | null;
  level: GardenLevel;
};

// October 2026 starts on a Thursday (Monday-first grid => three blanks).
const OCTOBER_LEVELS: GardenLevel[] = [
  0, 1, 0, 2, 3, 0, 0,
  1, 0, 2, 0, 1, 0, 0,
  2, 0, 0, 3, 0, 1, 0,
  0, 2, 0, 0, 1, 0, 0,
  0, 2, 0,
];

const LEADING_BLANKS = 3;

export const sampleGardenDays: GardenDay[] = [
  ...Array.from({ length: LEADING_BLANKS }, () => ({ day: null, level: 0 as const })),
  ...OCTOBER_LEVELS.map((level, index) => ({ day: index + 1, level })),
  { day: null, level: 0 },
];

export const sampleGardenStats = {
  sessions: 9,
  averageScore: 82,
  streakDays: 4,
};

export const sampleGardenAchievements = [
  {
    id: 'first-leaf',
    title: 'Chiếc lá đầu tiên',
    description: 'Hoàn thành những phiên đầu tiên trong vườn.',
    icon: 'leaf-outline' as const,
    tone: 'moss' as const,
  },
  {
    id: 'streak-4',
    title: 'Bốn ngày liên tiếp',
    description: 'Giữ nhịp tập trung đều đặn mỗi ngày.',
    icon: 'flame-outline' as const,
    tone: 'accentSoft' as const,
  },
  {
    id: 'garden-grows',
    title: 'Khu vườn đang lớn',
    description: 'Chạm mốc 9 phiên trong tháng này.',
    icon: 'trophy-outline' as const,
    tone: 'primarySoft' as const,
  },
];
