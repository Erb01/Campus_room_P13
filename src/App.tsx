import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Clock, DoorClosed, MapPin, Info, Sparkles, AlertTriangle } from 'lucide-react';
import { ROOMS, CURRENT_TIME } from './data';
import { checkAvailability, parseTimeInput } from './validation';
import type { AvailabilityResult } from './types';
import {
  buildPayload,
  getTrustedMessage,
  mapResultToReasonCode,
  requestExplanation,
  validateContext,
  type ExplanationContext,
} from './explanation';

type ExplainPhase = 'idle' | 'loading' | 'done' | 'fallback';

function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function App() {
  const [roomId, setRoomId] = useState(ROOMS[0].id);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [result, setResult] = useState<AvailabilityResult | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explainPhase, setExplainPhase] = useState<ExplainPhase>('idle');
  const [explainNotice, setExplainNotice] = useState<string | null>(null);
  const requestSeq = useRef(0);

  const selectedRoom = useMemo(
    () => ROOMS.find((r) => r.id === roomId) ?? ROOMS[0],
    [roomId]
  );

  function handleCheck() {
    const start = parseTimeInput(startInput);
    const end = parseTimeInput(endInput);
    if (start === null || end === null) {
      setResult({
        available: false,
        reason: 'Please enter valid whole numbers for start and end times.',
      });
      return;
    }
    setResult(checkAvailability(selectedRoom, start, end, CURRENT_TIME));
  }

  function handleReset() {
    setStartInput('');
    setEndInput('');
    setResult(null);
  }

  // Clear the old explanation whenever inputs or room change
  useEffect(() => {
    setExplanation(null);
    setExplainPhase('idle');
    setExplainNotice(null);
  }, [startInput, endInput, roomId]);

  function buildContext(res: AvailabilityResult, start: number, end: number): ExplanationContext | null {
    const reasonCode = mapResultToReasonCode(res, start, end, CURRENT_TIME);
    const overlapMatch = res.reason.match(/\((\d+)–(\d+)\)/);
    const context: ExplanationContext = {
      roomId: selectedRoom.id,
      start,
      end,
      available: res.available,
      reasonCode,
      ...(overlapMatch ? { conflictStart: Number(overlapMatch[1]), conflictEnd: Number(overlapMatch[2]) } : {}),
    };
    try {
      validateContext(context);
      buildPayload(context);
      return context;
    } catch {
      setExplainPhase('fallback');
      setExplainNotice('The explanation request was not valid. Showing a fallback.');
      setExplanation(getTrustedMessage(reasonCode));
      return null;
    }
  }

  async function handleExplain() {
    if (!result || explainPhase === 'loading') return;
    const start = parseTimeInput(startInput);
    const end = parseTimeInput(endInput);
    if (start === null || end === null) {
      setExplainPhase('fallback');
      setExplainNotice('Please enter valid times before requesting an explanation.');
      setExplanation(null);
      return;
    }
    const context = buildContext(result, start, end);
    if (!context) return;

    const seq = ++requestSeq.current;
    setExplainPhase('loading');
    setExplainNotice(null);
    setExplanation(null);

    const outcome = await requestExplanation(context);
    if (seq !== requestSeq.current) return; // ignore late responses

    if (outcome.ok && outcome.explanation) {
      setExplanation(outcome.explanation);
      setExplainPhase('done');
    } else {
      setExplanation(getTrustedMessage(context.reasonCode));
      setExplainNotice(outcome.error ?? 'The explanation is unavailable. Showing a fallback.');
      setExplainPhase('fallback');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-700 to-blue-900 text-white">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
          <div className="flex items-center gap-3">
            <MapPin className="h-8 w-8 flex-shrink-0" />
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Smart Campus Room Availability</h1>
              <p className="mt-1 text-sm text-blue-100 sm:text-base">
                Check whether a campus room is free for your desired time slot.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
        {/* Format explanation */}
        <section className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-blue-900">How time inputs work</h2>
              <p className="mt-1 text-sm text-blue-800">
                Enter times as <strong>minutes from midnight</strong> (0–1440, where 1440 = 24:00).
                For example: <code className="rounded bg-blue-100 px-1">540</code> = 09:00,
                <code className="ml-1 rounded bg-blue-100 px-1">600</code> = 10:00,
                <code className="ml-1 rounded bg-blue-100 px-1">1020</code> = 17:00.
              </p>
            </div>
          </div>
        </section>

        {/* Room selector */}
        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <label htmlFor="room" className="block text-sm font-semibold text-slate-700">
            Select a room
          </label>
          <select
            id="room"
            value={roomId}
            onChange={(e) => {
              setRoomId(e.target.value);
              setResult(null);
            }}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          >
            {ROOMS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.blocked ? ' — Blocked' : ''}
              </option>
            ))}
          </select>

          {/* Room status details */}
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-2 text-sm">
              {selectedRoom.blocked ? (
                <>
                  <DoorClosed className="h-4 w-4 text-red-500" />
                  <span className="font-medium text-red-700">This room is blocked.</span>
                </>
              ) : (
                <>
                  <DoorClosed className="h-4 w-4 text-green-600" />
                  <span className="font-medium text-green-700">Room is not blocked.</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-slate-500" />
              <span className="font-medium text-slate-700">
                Current time: {CURRENT_TIME} min ({formatTime(CURRENT_TIME)})
              </span>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700">Existing bookings:</p>
              {selectedRoom.bookings.length === 0 ? (
                <p className="mt-1 text-sm text-slate-500">No existing bookings.</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {selectedRoom.bookings.map((b, i) => (
                    <li
                      key={i}
                      className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-sm text-slate-700"
                    >
                      {b.start}–{b.end} min ({formatTime(b.start)}–{formatTime(b.end)})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Time inputs */}
        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-sm font-semibold text-slate-700">Enter your requested time slot</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="start" className="block text-sm font-medium text-slate-600">
                Start time (minutes)
              </label>
              <input
                id="start"
                type="number"
                inputMode="numeric"
                min={0}
                max={1440}
                value={startInput}
                onChange={(e) => {
                  setStartInput(e.target.value);
                  setResult(null);
                }}
                placeholder="e.g. 700"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
            <div>
              <label htmlFor="end" className="block text-sm font-medium text-slate-600">
                End time (minutes)
              </label>
              <input
                id="end"
                type="number"
                inputMode="numeric"
                min={0}
                max={1440}
                value={endInput}
                onChange={(e) => {
                  setEndInput(e.target.value);
                  setResult(null);
                }}
                placeholder="e.g. 760"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={handleCheck}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-300 active:bg-blue-800"
            >
              Check Availability
            </button>
            <button
              onClick={handleReset}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200"
            >
              Reset
            </button>
          </div>
        </section>

        {/* Result */}
        {result && (
          <section
            className={`rounded-xl border p-4 shadow-sm sm:p-6 ${
              result.available
                ? 'border-green-200 bg-green-50'
                : 'border-red-200 bg-red-50'
            }`}
          >
            <div className="flex items-start gap-3">
              {result.available ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 flex-shrink-0 text-green-600" />
              ) : (
                <XCircle className="mt-0.5 h-6 w-6 flex-shrink-0 text-red-600" />
              )}
              <div>
                <p
                  className={`text-lg font-bold ${
                    result.available ? 'text-green-800' : 'text-red-800'
                  }`}
                >
                  {result.available ? 'Available' : 'Unavailable'}
                </p>
                <p
                  className={`mt-1 text-sm ${
                    result.available ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {result.reason}
                </p>
              </div>
            </div>

            {/* Explain availability */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={handleExplain}
                disabled={explainPhase === 'loading'}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {explainPhase === 'loading' ? 'Explaining…' : 'Explain availability'}
              </button>
              {explainPhase === 'loading' && (
                <p className="mt-2 text-sm text-slate-500">Preparing an explanation…</p>
              )}
              {explanation && (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  <p className="font-medium text-slate-800">Mock explanation</p>
                  <p className="mt-1 whitespace-pre-wrap">{explanation}</p>
                  {explainPhase === 'fallback' && explainNotice && (
                    <p className="mt-2 flex items-start gap-1 text-xs text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                      {explainNotice}
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Footer note */}
        <p className="mt-8 text-center text-xs text-slate-400">
          This is a prototype. No bookings are saved or confirmed.
        </p>
      </main>
    </div>
  );
}

export default App;
