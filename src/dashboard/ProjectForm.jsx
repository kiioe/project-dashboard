import React, { useEffect, useState } from 'react';
import { MONEY_TYPING, CURRENCIES, formatMoney, parseMoney } from '../money';
import { DateInput } from '../dates';

// The add / edit project form (desktop panel, or inside the phone's slide-up panel).
// A new project asks only for Name, Event date and Client (agreed 29 Nov 2026). The rest is filled from
// defaults and summed up in one line ("GBP · £45/h · Owner: you · No budget") with "Change" to open them.
// Editing a project shows every field. Every field has a visible label; placeholders are hints only.
const labelClass = 'block text-sm font-medium text-slate-700 mb-1';

function Field({ id, label, hint, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

export default function ProjectForm({ d }) {
  const { isAdmin, isPhone, inputClass, projects, showAddForm, newProject, setNewProject, projectError, editingId, currencyLocked, closeProjectForm, saveProject, fd } = d;
  const [showMore, setShowMore] = useState(false);
  useEffect(() => { setShowMore(false); }, [showAddForm, editingId]);
  if (!(showAddForm && isAdmin)) return null;

  const isNew = editingId === null;
  // Clients from the organisation's other projects (latest address for each), for the Client suggestions.
  const pastClients = [];
  [...projects].sort((a, b) => b.id - a.id).forEach(p => {
    const name = (p.client_name || '').trim();
    if (name && p.id !== editingId && !pastClients.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      pastClients.push({ name, address: p.client_address || '' });
    }
  });
  const expanded = !isNew || showMore;
  const symbol = CURRENCIES[newProject.currency].symbol;
  const set = (changes) => setNewProject({ ...newProject, ...changes });
  const setMoney = (key) => (e) => { if (MONEY_TYPING.test(e.target.value)) set({ [key]: e.target.value }); };
  const field = `${inputClass} w-full text-base`;

  const rate = parseMoney(newProject.hourlyRate);
  const budget = parseMoney(newProject.budget);
  const summary = [
    newProject.currency,
    rate ? `${formatMoney(rate, newProject.currency)}/h` : 'No hourly rate',
    `Owner: ${newProject.owner || 'none'}`,
    budget ? `Budget ${formatMoney(budget, newProject.currency)}` : 'No budget',
    newProject.startDate ? `Starts ${fd(newProject.startDate)}` : null
  ].filter(Boolean).join(' · ');

  return (
    <div className={isPhone ? '' : 'bg-white p-6 rounded-xl shadow-md border border-slate-200 mb-8'}>
      {!isPhone && (
        <h2 className="text-xl font-bold text-slate-800 mb-4">
          {isNew ? 'New project' : `Edit project: ${projects.find(p => p.id === editingId)?.name ?? ''}`}
        </h2>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field id="project-name" label="Name">
          <input id="project-name" type="text" placeholder="Smith wedding" value={newProject.name} autoFocus={isNew && !isPhone}
            onChange={(e) => set({ name: e.target.value })} className={field} />
        </Field>
        <Field id="project-event-date" label="Event date">
          <DateInput id="project-event-date" value={newProject.endDate}
            onChange={(e) => set({ endDate: e.target.value })} className={field} />
        </Field>
        <Field id="project-client" label="Client">
          <input id="project-client" type="text" placeholder="Jane Smith" maxLength={120} value={newProject.clientName} list="project-client-list" autoComplete="off"
            onChange={(e) => {
              // Picking a client from another project also fills their address (if this one has none yet).
              const known = pastClients.find(c => c.name.toLowerCase() === e.target.value.trim().toLowerCase());
              set({ clientName: e.target.value, ...(known && !newProject.clientAddress ? { clientAddress: known.address } : {}) });
            }} className={field} />
          <datalist id="project-client-list">
            {pastClients.map(c => <option key={c.name} value={c.name} />)}
          </datalist>
        </Field>
      </div>

      {!expanded && (
        <div className="flex items-start justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mt-4 text-sm text-slate-600">
          <span>{summary}</span>
          <button type="button" onClick={() => setShowMore(true)} className="text-blue-700 font-medium shrink-0">Change</button>
        </div>
      )}

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <Field id="project-start" label="Start date" hint="When you start planning. Today unless you change it.">
            <DateInput id="project-start" value={newProject.startDate}
              onChange={(e) => set({ startDate: e.target.value })} className={field} />
          </Field>
          <Field id="project-status" label="Status">
            <select id="project-status" value={newProject.status} onChange={(e) => set({ status: e.target.value })} className={field}>
              <option>Planning</option>
              <option>In Progress</option>
              <option>Completed</option>
            </select>
          </Field>
          <Field id="project-owner" label="Owner">
            <input id="project-owner" type="text" value={newProject.owner} onChange={(e) => set({ owner: e.target.value })} className={field} />
          </Field>
          <Field id="project-currency" label="Currency" hint={currencyLocked ? 'Fixed, because this project already has cost categories.' : undefined}>
            <select id="project-currency" value={newProject.currency} disabled={currencyLocked}
              onChange={(e) => set({ currency: e.target.value })} className={`${field} disabled:bg-slate-100 disabled:text-slate-500`}>
              {Object.entries(CURRENCIES).map(([code, c]) => <option key={code} value={code}>{c.label}</option>)}
            </select>
          </Field>
          <Field id="project-budget" label={`Budget (${symbol})`} hint="Leave blank if there's no budget.">
            <input id="project-budget" type="text" inputMode="decimal" placeholder="0" value={newProject.budget}
              onChange={setMoney('budget')} className={field} />
          </Field>
          <Field id="project-rate" label={`Hourly rate (${symbol})`} hint="For logged time. New projects use the rate in Settings.">
            <input id="project-rate" type="text" inputMode="decimal" placeholder="0" value={newProject.hourlyRate}
              onChange={setMoney('hourlyRate')} className={field} />
          </Field>
          <Field id="project-spent" label={`Spent so far, not itemised (${symbol})`} hint="Usually blank. Paid cost items are added for you.">
            <input id="project-spent" type="text" inputMode="decimal" placeholder="0" value={newProject.spent}
              onChange={setMoney('spent')} className={field} />
          </Field>
          <Field id="project-client-address" label="Client address (optional)" hint="Shown on invoices." className="md:col-span-2">
            <textarea id="project-client-address" rows={2} maxLength={500} value={newProject.clientAddress}
              onChange={(e) => set({ clientAddress: e.target.value })} className={field} />
          </Field>
        </div>
      )}

      <p className="text-sm text-slate-500 mt-4">
        Progress comes from the project’s tasks{isNew ? '; add them after saving.' : '.'}
      </p>
      <div className="flex gap-4 mt-4">
        <button onClick={saveProject} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
          {isNew ? 'Create project' : 'Save changes'}
        </button>
        <button onClick={closeProjectForm} className="bg-slate-200 text-slate-700 px-6 py-2 rounded-lg hover:bg-slate-300 transition-colors">
          Cancel
        </button>
      </div>
      {projectError && <p className="text-red-600 text-sm mt-3" role="alert">{projectError}</p>}
    </div>
  );
}
