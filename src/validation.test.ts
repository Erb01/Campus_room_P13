import { describe, expect, it } from 'vitest';
import { checkAvailability, parseTimeInput } from './validation';
import { CURRENT_TIME } from './data';
import type { Room } from './types';

const NOW = CURRENT_TIME;

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: 'A101',
    name: 'Room A101',
    blocked: false,
    bookings: [{ start: 600, end: 660 }],
    ...overrides,
  };
}

describe('checkAvailability', () => {
  // AC1: valid time, future start, and same-day limits
  it('T01: 660-720 => true (valid future slot after the existing booking)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 660, 720, NOW);
    expect(result.available).toBe(true);
  });

  it('T02: 540-570 => false (starting exactly now is rejected)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 540, 570, NOW);
    expect(result.available).toBe(false);
    expect(result.reason).toContain('A start equal to now is not allowed.');
  });

  it('T03: 720-720 => false (start must be strictly earlier than end)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 720, 720, NOW);
    expect(result.available).toBe(false);
  });

  it('T04: 750-720 => false (end before start)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 750, 720, NOW);
    expect(result.available).toBe(false);
  });

  it('T05: 1380-1441 => false (end is outside the same day)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 1380, 1441, NOW);
    expect(result.available).toBe(false);
  });

  it('T16: 510-530 => false because the request is in the past', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 510, 530, NOW);
    expect(result.available).toBe(false);
  });

  it('T18: -10-30 => false (start is below the minimum time 0)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, -10, 30, NOW);
    expect(result.available).toBe(false);
  });

  it('T19: NaN-720 => false (invalid number input is rejected)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, Number.NaN, 720, NOW);
    expect(result.available).toBe(false);
  });

  // AC2: maximum duration of 120 minutes
  it('T06: 720-840 => true (duration is exactly 120 minutes, allowed)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 720, 840, NOW);
    expect(result.available).toBe(true);
  });

  it('T07: 720-841 => false (duration exceeds 120 minutes)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 720, 841, NOW);
    expect(result.available).toBe(false);
  });

  it('T07b: 720-841 => shows requested 121-minute duration and 120-minute limit in feedback', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 720, 841, NOW);
    expect(result.available).toBe(false);
    expect(result.reason).toContain('Booking duration cannot exceed 120 minutes');
    expect(result.reason).toContain('requested 121 minutes');
    expect(result.reason).toContain('at most 120 minutes');
  });

  // AC4: overlaps and allowed touching endpoints
  it('T08: 570-600 => true (ends exactly at the start of the existing booking)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 570, 600, NOW);
    expect(result.available).toBe(true);
  });

  it('T09: 630-690 => false (overlaps the existing booking 600-660)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 630, 690, NOW);
    expect(result.available).toBe(false);
  });

  it('T10: 570-690 => false (overlaps the existing booking 600-660)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 570, 690, NOW);
    expect(result.available).toBe(false);
  });

  it('T11: 615-645 => false (inside the existing booking 600-660)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 615, 645, NOW);
    expect(result.available).toBe(false);
  });

  it('T12: 600-660 => false (exactly matches the existing booking)', () => {
    const room = makeRoom();
    const result = checkAvailability(room, 600, 660, NOW);
    expect(result.available).toBe(false);
  });

  it('T17: bookings=[600-660, 780-840], request 810-870 => false (overlaps the second booking)', () => {
    const room = makeRoom({ bookings: [{ start: 600, end: 660 }, { start: 780, end: 840 }] });
    const result = checkAvailability(room, 810, 870, NOW);
    expect(result.available).toBe(false);
  });

  // AC3: blocked room
  it('T13: 660-720 with blocked=true => false', () => {
    const room = makeRoom({ blocked: true });
    const result = checkAvailability(room, 660, 720, NOW);
    expect(result.available).toBe(false);
  });

  // AC4 variant: empty bookings allow a valid slot
  it('T14: 630-690 with bookings=[] => true', () => {
    const room = makeRoom({ bookings: [] });
    const result = checkAvailability(room, 630, 690, NOW);
    expect(result.available).toBe(true);
  });

  // AC5: correct result and unchanged booking data
  it('T15: 660-720 => true, and the original bookings and their objects must remain unchanged', () => {
    const room = makeRoom();
    const originalBookings = room.bookings;
    const originalFirst = room.bookings[0];

    const result = checkAvailability(room, 660, 720, NOW);
    expect(result.available).toBe(true);

    expect(room.bookings).toBe(originalBookings);
    expect(room.bookings[0]).toBe(originalFirst);
    expect(room.bookings).toEqual([{ start: 600, end: 660 }]);
    expect(room.bookings.length).toBe(1);
  });

  it('T20: rejected overlap leaves the original bookings and nested values unchanged', () => {
    const room = makeRoom({ bookings: [{ start: 600, end: 660 }, { start: 780, end: 840 }] });
    const originalBookings = room.bookings;
    const originalBookingValues = room.bookings.map((booking) => ({ ...booking }));

    const result = checkAvailability(room, 630, 690, NOW);
    expect(result.available).toBe(false);

    expect(room.bookings).toBe(originalBookings);
    expect(room.bookings).toEqual(originalBookingValues);
    expect(room.bookings[0]).toEqual({ start: 600, end: 660 });
    expect(room.bookings[1]).toEqual({ start: 780, end: 840 });
  });
});

describe('parseTimeInput', () => {
  it('returns the integer for a valid numeric string', () => {
    expect(parseTimeInput('540')).toBe(540);
  });

  it('returns null for a string with trailing non-numeric characters', () => {
    expect(parseTimeInput('540abc')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(parseTimeInput('')).toBeNull();
  });

  it('returns null for a fully non-numeric string', () => {
    expect(parseTimeInput('noon')).toBeNull();
  });

  it('returns null for a non-integer decimal', () => {
    expect(parseTimeInput('540.5')).toBeNull();
  });
});
