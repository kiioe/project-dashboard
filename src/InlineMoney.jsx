import React, { useState } from 'react';
import { MONEY_TYPING, parseMoney } from './money';

// Edit a figure in place (agreed 29 Nov 2026): tap it, type, then Enter or tap away to save; Escape cancels.
// Used for project budgets, category budgets and cost items' quantity and unit cost (admins only).
// `positive` = must be more than 0 (quantities). onSave(number) returns true when saved.
export default function InlineMoney({ value, display, label, onSave, canEdit = true, positive = false, className = '' }) {
  const [text, setText] = useState(null); // null = not editing
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!canEdit) return <span className={className}>{display}</span>;

  const finish = async () => {
    if (text === null || busy) return;
    const n = parseMoney(text);
    if (n === null || (positive && n <= 0)) {
      setError(positive ? 'More than 0, up to 2 decimal places' : '0 or more, up to 2 decimal places');
      return;
    }
    if (n === Number(value)) { setText(null); setError(''); return; }
    setBusy(true);
    const ok = await onSave(n);
    setBusy(false);
    if (ok) { setText(null); setError(''); } else setError('Not saved. Try again.');
  };

  if (text === null) {
    return (
      <button type="button" aria-label={`Change ${label}`} title="Tap to change"
        onClick={(e) => { e.stopPropagation(); setText(String(Number(value))); }}
        className={`underline decoration-dotted decoration-slate-400 underline-offset-2 hover:text-blue-700 ${className}`}>
        {display}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-col">
      <input aria-label={label} autoFocus inputMode="decimal" value={text} disabled={busy}
        onFocus={(e) => e.target.select()}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => { if (MONEY_TYPING.test(e.target.value)) { setText(e.target.value); setError(''); } }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') finish();
          if (e.key === 'Escape') { setText(null); setError(''); }
        }}
        onBlur={finish}
        className="w-24 px-2 py-1 border border-blue-400 rounded text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      {error && <span className="text-xs text-red-600" role="alert">{error}</span>}
    </span>
  );
}
