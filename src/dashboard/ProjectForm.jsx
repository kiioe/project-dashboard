import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { MONEY_TYPING, CURRENCIES, parseMoney, formatMoney } from '../money';
import { DateInput, useDates } from '../dates';

// The add / edit project form (desktop panel, or inside the phone's slide-up panel).
// Short form (agreed 29 Nov 2026): a new project asks only Name, Event date and Client.
// Everything else is filled from defaults and sits under a folded "More details",
// whose summary line shows what will be used. Editing opens with More details unfolded.
const labelClass = 'block text-xs font-medium text-slate-600 mb-1';

function Field({ label, htmlFor, children, className = '' }) {
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

export default function ProjectForm({ d }) {
  const { isAdmin, isPhone, inputClass, projects, showAddForm, newProject, setNewProject, projectError, editingId, currencyLocked, closeProjectForm, saveProject, knownClients = [] } = d;
  const { date } = useDates();
  const [openFor, setOpenFor] = useState(undefined); // More details unfolded? undefined = default (folded when adding)
  useEffect(() => { setOpenFor(undefined); }, [showAddForm, editingId]); // each form opens in its default state
  if (!(showAddForm && isAdmin)) return null;
  const adding = editingId === null;
  const moreOpen = openFor === undefined ? !adding : openFor;
  const toggleMore = () => setOpenFor(!moreOpen);
  const formSymbol = CURRENCIES[newProject.currency].symbol;
  const field = `${inputClass} w-full`;
  const set = (changes) => setNewProject({ ...newProject, ...changes });

  const onClient = (name) => {
    const known = knownClients.find(c => c.name.toLowerCase() === name.trim().toLowerCase());
    // Picking a client used before fills in their address too (if none typed yet).
    set({ clientName: name, ...(known && !newProject.clientAddress.trim() ? { clientAddress: known.address } : {}) });
  };

  const rate = parseMoney(newProject.hourlyRate);
  const budget = parseMoney(newProject.budget);
  const summary = [
    rate ? `${formatMoney(rate, newProject.currency)}/h` : 'No hourly rate',
    newProject.currency,
    newProject.owner ? `Owner: ${newProject.owner}` : 'No owner',
    budget ? `Budget ${formatMoney(budget, newProject.currency)}` : 'No budget',
    newProject.startDate ? `Starts ${date(newProject.startDate)}` : 'Starts today'
  ].join(' · ');

  return (
    <div className={isPhone ? '' : 'bg-white p-6 rounded-xl shadow-md border border-slate-200 mb-8'}>
      {!isPhone && (
        <h2 className="text-xl font-bold text-slate-800 mb-4">
          {adding ? 'New project' : `Edit project: ${projects.find(p => p.id === editingId)?.name ?? ''}`}
        </h2>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field label="Name" htmlFor="project-name">
          <input id="project-name" type="text" placeholder="Smith wedding" value={newProject.name}
            onChange={(e) => set({ name: e.target.value })} className={field} />
        </Field>
        <Field label="Event date" htmlFor="project-event-date">
          <DateInput id="project-event-date" value={newProject.endDate}
            onChange={(e) => set({ endDate: e.target.value })} className={field} />
        </Field>
        <Field label="Client" htmlFor="project-client">
          <input id="project-client" type="text" list="project-known-clients" placeholder="Jo Smith" maxLength={120}
            value={newProject.clientName} onChange={(e) => onClient(e.target.value)} className={field} />
          <datalist id="project-known-clients">
            {knownClients.map(c => <option key={c.name} value={c.name} />)}
          </datalist>
        </Field>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3">
        <button type="button" onClick={toggleMore} aria-expanded={moreOpen}
          className="flex items-start gap-1 text-left text-sm min-h-[40px]">
          {moreOpen ? <ChevronDown size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> : <ChevronRight size={18} className="mt-0.5 shrink-0" aria-hidden="true" />}
          <span>
            <span className="font-medium text-slate-800">More details</span>
            {!moreOpen && <span className="block text-slate-500">{summary}</span>}
          </span>
        </button>

        {moreOpen && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
            <Field label="Start date (blank = today)" htmlFor="project-start-date">
              <DateInput id="project-start-date" value={newProject.startDate}
                onChange={(e) => set({ startDate: e.target.value })} className={field} />
            </Field>
            <Field label="Status" htmlFor="project-status">
              <select id="project-status" value={newProject.status} onChange={(e) => set({ status: e.target.value })} className={field}>
                <option>Planning</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>
            </Field>
            <Field label="Owner" htmlFor="project-owner">
              <input id="project-owner" type="text" value={newProject.owner}
                onChange={(e) => set({ owner: e.target.value })} className={field} />
            </Field>
            <Field label="Currency" htmlFor="project-currency">
              <select id="project-currency" value={newProject.currency} disabled={currencyLocked}
                title={currencyLocked ? 'Currency can’t change once the project has cost categories' : undefined}
                onChange={(e) => set({ currency: e.target.value })}
                className={`${field} disabled:bg-slate-100 disabled:text-slate-500`}>
                {Object.entries(CURRENCIES).map(([code, c]) => <option key={code} value={code}>{c.label}</option>)}
              </select>
            </Field>
            <Field label={`Budget (${formSymbol}, blank = none)`} htmlFor="project-budget">
              <input id="project-budget" type="text" inputMode="decimal" value={newProject.budget}
                onChange={(e) => MONEY_TYPING.test(e.target.value) && set({ budget: e.target.value })} className={field} />
            </Field>
            <Field label={`Hourly rate (${formSymbol})`} htmlFor="project-rate">
              <input id="project-rate" type="text" inputMode="decimal" value={newProject.hourlyRate}
                onChange={(e) => MONEY_TYPING.test(e.target.value) && set({ hourlyRate: e.target.value })} className={field} />
            </Field>
            <Field label={`Spent so far, not itemised (${formSymbol})`} htmlFor="project-spent">
              <input id="project-spent" type="text" inputMode="decimal" value={newProject.spent}
                onChange={(e) => MONEY_TYPING.test(e.target.value) && set({ spent: e.target.value })} className={field} />
            </Field>
            <Field label="Client address (for invoices)" htmlFor="project-client-address" className="md:col-span-2">
              <textarea id="project-client-address" rows={2} maxLength={500} value={newProject.clientAddress}
                onChange={(e) => set({ clientAddress: e.target.value })} className={field} />
            </Field>
            <p className="text-xs text-slate-500 md:col-span-3">Progress comes from the project’s tasks.</p>
          </div>
        )}
      </div>

      <div className="flex gap-3 mt-4">
        <button onClick={saveProject}
          className="bg-blue-600 text-white px-6 min-h-[44px] rounded-lg hover:bg-blue-700 transition-colors">
          {adding ? 'Create project' : 'Save changes'}
        </button>
        <button onClick={closeProjectForm}
          className="text-slate-600 px-4 min-h-[44px] rounded-lg hover:bg-slate-100 transition-colors">
          Cancel
        </button>
      </div>
      {currencyLocked && moreOpen && (
        <p className="text-slate-500 text-sm mt-3">The currency is fixed because this project already has cost categories.</p>
      )}
      {projectError && <p className="text-red-600 text-sm mt-3" role="alert">{projectError}</p>}
    </div>
  );
}
