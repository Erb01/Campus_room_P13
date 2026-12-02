export interface ExplanationContext {
  roomId: string;
  start: number;
  end: number;
  available: boolean;
  reasonCode: ReasonCode;
  conflictStart?: number;
  conflictEnd?: number;
}

export type ReasonCode =
  | 'invalid_time'
  | 'past_time'
  | 'out_of_range'
  | 'duration'
  | 'blocked_room'
  | 'overlap'
  | 'available';

export const EXPLANATION_MAX_CHARS = 300;

const MAX_PAYLOAD_CHARS = 2000;

const REASON_MESSAGES: Record<ReasonCode, string> = {
  invalid_time: 'The times are not valid. Start and end must be numbers where start is earlier than end.',
  past_time: 'This slot is in the past. The start time must be after the current time.',
  out_of_range: 'The times are outside the allowed range of 0 to 1440 minutes from midnight.',
  duration: 'This slot is too long. The maximum booking duration is 120 minutes.',
  blocked_room: 'This room is blocked and cannot be booked.',
  overlap: 'This slot overlaps an existing booking. Touching endpoints are allowed.',
  available: 'This slot is free and can be booked.',
};

export const SYSTEM_INSTRUCTION =
  'You explain room availability decisions to students. ' +
  'You receive a structured result from a trusted rule engine. ' +
  'You must never change the decision, never create or modify bookings, ' +
  'and never invent rules that the rule engine does not have. ' +
  'Answer in one plain-text sentence of at most 300 characters.';

export class ExplanationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExplanationValidationError';
  }
}

// The engine's reason strings are the single source of truth; derive the code
// from them so rule-order drift in validation.ts cannot mislabel results.
export function mapResultToReasonCode(result: AvailabilityResultLike, start: number, end: number, now: number): ReasonCode {
  if (result.available) return 'available';
  if (result.reason.startsWith('Please enter valid numbers')) return 'invalid_time';
  if (result.reason.startsWith('Start and end times cannot be below')) return 'out_of_range';
  if (result.reason.startsWith('Start and end times cannot exceed')) return 'out_of_range';
  if (result.reason.startsWith('Start time must be strictly earlier')) return 'invalid_time';
  if (result.reason.startsWith('Start time must be strictly later')) return 'past_time';
  if (result.reason.startsWith('Booking duration cannot exceed')) return 'duration';
  if (result.reason.startsWith('This room is currently blocked')) return 'blocked_room';
  if (result.reason.startsWith('The requested time overlaps')) return 'overlap';
  // Fallbacks for callers that bypass the engine (kept from the old behavior).
  if (Number.isNaN(start) || Number.isNaN(end) || start >= end) return 'invalid_time';
  if (start <= now) return 'past_time';
  if (end - start > 120) return 'duration';
  return 'overlap';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateContext(context: unknown): asserts context is ExplanationContext {
  if (context === null || typeof context !== 'object') {
    throw new ExplanationValidationError('Explanation context is missing.');
  }
  const ctx = context as Record<string, unknown>;
  if (typeof ctx.roomId !== 'string' || ctx.roomId.trim() === '') {
    throw new ExplanationValidationError('A room must be selected.');
  }
  if (!isFiniteNumber(ctx.start) || !isFiniteNumber(ctx.end)) {
    throw new ExplanationValidationError('Start and end times must be valid numbers.');
  }
  if (typeof ctx.available !== 'boolean') {
    throw new ExplanationValidationError('An availability decision from the rule engine is required.');
  }
  if (typeof ctx.reasonCode !== 'string' || !(ctx.reasonCode in REASON_MESSAGES)) {
    throw new ExplanationValidationError('Unknown explanation reason.');
  }
}

export function buildPayload(context: ExplanationContext): string {
  const payload = JSON.stringify({
    roomId: context.roomId,
    start: context.start,
    end: context.end,
    available: context.available,
    reasonCode: context.reasonCode,
    ...(context.conflictStart !== undefined ? { conflictStart: context.conflictStart } : {}),
    ...(context.conflictEnd !== undefined ? { conflictEnd: context.conflictEnd } : {}),
  });
  if (payload.length > MAX_PAYLOAD_CHARS) {
    throw new ExplanationValidationError('Explanation request is too large.');
  }
  return payload;
}

export function validateExplanation(
  text: unknown,
  context: ExplanationContext
): string {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new ExplanationValidationError('The explanation was empty.');
  }
  const trimmed = text.trim();
  if (trimmed.length > EXPLANATION_MAX_CHARS) {
    throw new ExplanationValidationError('The explanation is too long.');
  }
  const expected = REASON_MESSAGES[context.reasonCode];
  if (trimmed !== expected) {
    throw new ExplanationValidationError('The explanation did not match the rule engine result.');
  }
  return trimmed;
}

export function getTrustedMessage(reasonCode: ReasonCode): string {
  return REASON_MESSAGES[reasonCode];
}

export type AvailabilityResultLike = { available: boolean; reason: string };

export interface ExplanationOutcome {
  ok: boolean;
  explanation?: string;
  error?: string;
}

export function requestExplanation(
  context: ExplanationContext,
  options: { mode?: 'normal' | 'timeout' | 'error' | 'invalid'; timeoutMs?: number } = {}
): Promise<ExplanationOutcome> {
  const timeoutMs = options.timeoutMs ?? 3000;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve({ ok: false, error: 'The explanation took too long. Showing a fallback.' });
    }, timeoutMs);

    const delay = options.mode === 'timeout' ? 3500 : 30;
    setTimeout(() => {
      clearTimeout(timer);
      if (options.mode === 'error') {
        resolve({ ok: false, error: 'The explanation service reported an error. Showing a fallback.' });
        return;
      }
      if (options.mode === 'invalid') {
        resolve({ ok: false, error: 'The explanation was not valid. Showing a fallback.' });
        return;
      }
      try {
        const text = REASON_MESSAGES[context.reasonCode];
        const validated = validateExplanation(text, context);
        resolve({ ok: true, explanation: validated });
      } catch (err) {
        resolve({ ok: false, error: err instanceof Error ? err.message : 'Unknown error.' });
      }
    }, delay);
  });
}
