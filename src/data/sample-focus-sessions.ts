export type SampleFocusStatus = 'Hoàn thành' | 'Kết thúc sớm' | 'Đã hủy';

export type SampleFocusSession = {
  id: string;
  title: string;
  dateLabel: string;
  time: string;
  minutes: number;
  score: number;
  status: SampleFocusStatus;
  /** 0 = Thứ hai … 6 = Chủ nhật, used by the week chart. */
  dayIndex: number;
};

export const sampleFocusSessions: SampleFocusSession[] = [
  {
    id: 'sample-1',
    title: 'Thiết kế luồng refresh token',
    dateLabel: 'Hôm nay',
    time: '09:20',
    minutes: 42,
    score: 88,
    status: 'Hoàn thành',
    dayIndex: 0,
  },
  {
    id: 'sample-2',
    title: 'Ôn tập React Native',
    dateLabel: 'Hôm nay',
    time: '14:10',
    minutes: 25,
    score: 76,
    status: 'Hoàn thành',
    dayIndex: 0,
  },
  {
    id: 'sample-3',
    title: 'Tích hợp heartbeat cho phiên',
    dateLabel: 'Hôm qua',
    time: '15:05',
    minutes: 18,
    score: 61,
    status: 'Kết thúc sớm',
    dayIndex: 1,
  },
  {
    id: 'sample-4',
    title: 'Đọc tài liệu Expo Router',
    dateLabel: 'Hôm qua',
    time: '10:40',
    minutes: 30,
    score: 84,
    status: 'Hoàn thành',
    dayIndex: 1,
  },
  {
    id: 'sample-5',
    title: 'Dọn dẹp component cũ',
    dateLabel: '27/10',
    time: '20:15',
    minutes: 45,
    score: 91,
    status: 'Hoàn thành',
    dayIndex: 2,
  },
  {
    id: 'sample-6',
    title: 'Kiểm thử luồng đăng nhập',
    dateLabel: '26/10',
    time: '16:30',
    minutes: 12,
    score: 54,
    status: 'Đã hủy',
    dayIndex: 3,
  },
];

export const sampleWeekdayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export const sampleWeekSummary = {
  sessions: sampleFocusSessions.length,
  minutes: sampleFocusSessions.reduce((total, session) => total + session.minutes, 0),
  averageScore: Math.round(
    sampleFocusSessions.reduce((total, session) => total + session.score, 0) /
      sampleFocusSessions.length
  ),
  days: sampleWeekdayLabels.map((label, index) => ({
    label,
    minutes: sampleFocusSessions
      .filter((session) => session.dayIndex === index)
      .reduce((total, session) => total + session.minutes, 0),
  })),
};
