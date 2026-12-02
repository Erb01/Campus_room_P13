import type { Room } from './types';

export const CURRENT_TIME = 540;

export const ROOMS: Room[] = [
  {
    id: 'A101',
    name: 'Room A101',
    blocked: false,
    bookings: [{ start: 600, end: 660 }],
  },
  {
    id: 'B202',
    name: 'Room B202',
    blocked: true,
    bookings: [],
  },
];
