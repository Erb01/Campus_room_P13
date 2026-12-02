import { describe, expect, it } from 'vitest';
import {
  EXPLANATION_MAX_CHARS,
  buildPayload,
  getTrustedMessage,
  mapResultToReasonCode,
  requestExplanation,
  validateContext,
  validateExplanation,
  ExplanationValidationError,
  type ExplanationContext,
} from './explanation';
import { CURRENT_TIME } from './data';
import { checkAvailability } from './validation';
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

function makeContext(overrides: Partial<ExplanationContext> = {}): ExplanationContext {
  return {
    roomId: 'A101',
    start: 660,
    end: 720,
    available: true,
    reasonCode: 'available',
    ...overrides,
  };
}

describe('mapResultToReasonCode', () => {
  it('maps a successful result to available', () => {
    expect(mapResultToReasonCode({ available: true, reason: 'x' }, 660, 720, NOW)).toBe('available');
  });

  it('maps NaN end to invalid_time without touching the room data', () => {
    expect(mapResultToReasonCode({ available: false, reason: 'x' }, 660, Number.NaN, NOW)).toBe('invalid_time');
  });

  it('maps a start at or before now to past_time', () => {
    expect(mapResultToReasonCode({ available: false, reason: 'x' }, 540, 570, NOW)).toBe('past_time');
  });

  it('maps out-of-range times to out_of_range', () => {
    expect(mapResultToReasonCode({ available: false, reason: 'Start and end times cannot exceed 1440 (24:00).' }, 1380, 1441, NOW)).toBe('out_of_range');
  });

  it('maps a too-long slot to duration', () => {
    expect(mapResultToReasonCode({ available: false, reason: 'Booking duration cannot exceed 120 minutes.' }, 720, 841, NOW)).toBe('duration');
  });

  it('maps a blocked room by its trusted reason text', () => {
    expect(
      mapResultToReasonCode({ available: false, reason: 'This room is currently blocked and cannot be booked.' }, 660, 720, NOW)
    ).toBe('blocked_room');
  });

  it('maps an overlap by its trusted reason text', () => {
    expect(
      mapResultToReasonCode({ available: false, reason: 'The requested time overlaps an existing booking (600–660).' }, 630, 690, NOW)
    ).toBe('overlap');
  });

  // Regression (review F1): the engine checks the 0..1440 range BEFORE past-time,
  // so a negative start must map to out_of_range, not past_time.
  it('maps a negative start to out_of_range, matching the engine rule order', () => {
    const result = checkAvailability(makeRoom(), -10, 30, NOW);
    expect(result.available).toBe(false);
    expect(mapResultToReasonCode(result, -10, 30, NOW)).toBe('out_of_range');
  });

  it('maps an end above 1440 to out_of_range even with a start at or before now', () => {
    const result = checkAvailability(makeRoom(), 540, 1441, NOW);
    expect(result.available).toBe(false);
    expect(mapResultToReasonCode(result, 540, 1441, NOW)).toBe('out_of_range');
  });

  // Regression (review F2): the mapping must follow the engine's actual reason
  // strings; a wording change in validation.ts must fail these tests loudly.
  it('maps every engine reason string to the correct code (string contract)', () => {
    const room = makeRoom();
    const engineResults = [
      { input: [Number.NaN, 720] as const, result: checkAvailability(room, Number.NaN, 720, NOW), expected: 'invalid_time' },
      { input: [540, 570] as const, result: checkAvailability(room, 540, 570, NOW), expected: 'past_time' },
      { input: [-10, 30] as const, result: checkAvailability(room, -10, 30, NOW), expected: 'out_of_range' },
      { input: [1380, 1441] as const, result: checkAvailability(room, 1380, 1441, NOW), expected: 'out_of_range' },
      { input: [720, 841] as const, result: checkAvailability(room, 720, 841, NOW), expected: 'duration' },
      { input: [630, 690] as const, result: checkAvailability(room, 630, 690, NOW), expected: 'overlap' },
      { input: [570, 600] as const, result: checkAvailability(room, 570, 600, NOW), expected: 'available' },
    ] as const;
    for (const { input, result, expected } of engineResults) {
      expect(mapResultToReasonCode(result, input[0], input[1], NOW)).toBe(expected);
    }
    const blockedRoom = makeRoom({ blocked: true, bookings: [] });
    const blockedResult = checkAvailability(blockedRoom, 660, 720, NOW);
    expect(mapResultToReasonCode(blockedResult, 660, 720, NOW)).toBe('blocked_room');
  });
});

describe('validateContext', () => {
  it('accepts a complete context', () => {
    expect(() => validateContext(makeContext())).not.toThrow();
  });

  it('rejects a missing roomId', () => {
    const ctx = makeContext({ roomId: '' });
    expect(() => validateContext(ctx)).toThrow(ExplanationValidationError);
  });

  it('rejects non-numeric start', () => {
    const ctx = makeContext({ start: Number.NaN });
    expect(() => validateContext(ctx)).toThrow(ExplanationValidationError);
  });

  it('rejects a missing boolean decision', () => {
    const ctx = { ...makeContext(), available: 'yes' } as unknown as ExplanationContext;
    expect(() => validateContext(ctx)).toThrow(ExplanationValidationError);
  });

  it('rejects an unknown reason code', () => {
    const ctx = { ...makeContext(), reasonCode: 'surprise' } as unknown as ExplanationContext;
    expect(() => validateContext(ctx)).toThrow(ExplanationValidationError);
  });
});

describe('buildPayload', () => {
  it('produces JSON under 2000 characters for a normal context', () => {
    const payload = buildPayload(makeContext({ conflictStart: 600, conflictEnd: 660 }));
    expect(payload.length).toBeLessThan(2000);
    const parsed = JSON.parse(payload) as Record<string, unknown>;
    expect(parsed['roomId']).toBe('A101');
    expect(parsed['available']).toBe(true);
    expect(parsed['conflictStart']).toBe(600);
  });

  it('omits conflict details when they are not provided', () => {
    const parsed = JSON.parse(buildPayload(makeContext())) as Record<string, unknown>;
    expect('conflictStart' in parsed).toBe(false);
  });
});

describe('validateExplanation', () => {
  it('accepts the exact trusted template for the supplied reason code', () => {
    const ctx = makeContext();
    const text = getTrustedMessage('available');
    expect(validateExplanation(text, ctx)).toBe(text);
  });

  it('rejects an echoed boolean alone', () => {
    expect(() => validateExplanation('true', makeContext())).toThrow(ExplanationValidationError);
  });

  it('rejects empty text', () => {
    expect(() => validateExplanation('   ', makeContext())).toThrow(ExplanationValidationError);
  });

  it('rejects text longer than 300 characters', () => {
    const long = 'a'.repeat(EXPLANATION_MAX_CHARS + 1);
    expect(() => validateExplanation(long, makeContext())).toThrow(ExplanationValidationError);
  });

  it('rejects text that disagrees with the supplied reason code', () => {
    expect(() => validateExplanation(getTrustedMessage('blocked_room'), makeContext())).toThrow(
      ExplanationValidationError
    );
  });
});

describe('requestExplanation (mock adapter)', () => {
  it('returns the trusted template for a normal success', async () => {
    const outcome = await requestExplanation(makeContext());
    expect(outcome.ok).toBe(true);
    expect(outcome.explanation).toBe(getTrustedMessage('available'));
  });

  it('resolves with a fallback error in timeout mode', async () => {
    const outcome = await requestExplanation(makeContext(), { mode: 'timeout', timeoutMs: 50 });
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toMatch(/took too long/i);
  });

  it('resolves with a fallback error in error mode', async () => {
    const outcome = await requestExplanation(makeContext(), { mode: 'error' });
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toMatch(/reported an error/i);
  });

  it('resolves with a fallback error in invalid-output mode', async () => {
    const outcome = await requestExplanation(makeContext(), { mode: 'invalid' });
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toMatch(/not valid/i);
  });
});

describe('trusted messages', () => {
  it('gives a non-empty message for every reason code', () => {
    for (const code of [
      'invalid_time',
      'past_time',
      'out_of_range',
      'duration',
      'blocked_room',
      'overlap',
      'available',
    ] as const) {
      const message = getTrustedMessage(code);
      expect(message.length).toBeGreaterThan(0);
      expect(message.length).toBeLessThanOrEqual(EXPLANATION_MAX_CHARS);
    }
  });
});
