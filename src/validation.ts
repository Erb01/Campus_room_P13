import type { AvailabilityResult, Room } from './types';

export const MIN_TIME = 0;
export const MAX_TIME = 1440;
export const MAX_DURATION = 120;

export function parseTimeInput(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || !Number.isInteger(num)) return null;
  return num;
}

export function checkAvailability(
  room: Room,
  start: number,
  end: number,
  now: number
): AvailabilityResult {
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return { available: false, reason: 'Please enter valid numbers for start and end times.' };
  }

  if (start < MIN_TIME || end < MIN_TIME) {
    return { available: false, reason: `Start and end times cannot be below ${MIN_TIME}.` };
  }

  if (start > MAX_TIME || end > MAX_TIME) {
    return { available: false, reason: `Start and end times cannot exceed ${MAX_TIME} (24:00).` };
  }

  if (start >= end) {
    return { available: false, reason: 'Start time must be strictly earlier than end time.' };
  }

  if (start <= now) {
    return {
      available: false,
      reason: `Start time must be strictly later than the current time (${now}). A start equal to now is not allowed.`,
    };
  }

  const duration = end - start;
  if (duration > MAX_DURATION) {
    return {
      available: false,
      reason: `Booking duration cannot exceed ${MAX_DURATION} minutes (requested ${duration} minutes). Please choose a slot of at most ${MAX_DURATION} minutes.`,
    };
  }

  if (room.blocked) {
    return { available: false, reason: 'This room is currently blocked and cannot be booked.' };
  }

  const overlap = room.bookings.find(
    (b) => start < b.end && b.start < end
  );

  if (overlap) {
    return {
      available: false,
      reason: `The requested time overlaps an existing booking (${overlap.start}–${overlap.end}). Touching endpoints are allowed.`,
    };
  }

  return { available: true, reason: 'This room is available for the requested time.' };
}
