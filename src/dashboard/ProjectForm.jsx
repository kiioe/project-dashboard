import React from 'react';
import { MONEY_TYPING, CURRENCIES } from '../money';
import { DateInput } from '../dates';

// The add / edit project form (desktop panel, or inside the phone's slide-up panel).
export default function ProjectForm({ d }) {
  const { isAdmin, isPhone, inputClass, projects, showAddForm, newProject, setNewProject, projectError, editingId, currencyLocked, closeProjectForm, saveProject, categories } = d;
  if (!(showAddForm && isAdmin)) return null;
  const formSymbol = CURRENCIES[newProject.currency].symbol;
  return (
    <div className={isPhone ? '' : 'bg-white p-6 rounded-xl shadow-md border border-slate-200 mb-8'}>
      {!isPhone && (
        <h2 className="text-xl font-bold text-slate-800 mb-4">
          {editingId === null ? 'Add New Project' : `Edit Project: ${projects.find(p => p.id === editingId)?.name ?? ''}`}
        </h2>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          type="text"
          placeholder="Project Name"
          value={newProject.name}
          onChange={(e) => setNewProject({...newProject, name: e.target.value})}
          className={inputClass}
        />
        <select
          value={newProject.status}
          onChange={(e) => setNewProject({...newProject, status: e.target.value})}
          className={inputClass}
        >
          <option>Planning</option>
          <option>In Progress</option>
          <option>Completed</option>
        </select>
        <DateInput
          placeholder="Start Date"
          value={newProject.startDate}
          onChange={(e) => setNewProject({...newProject, startDate: e.target.value})}
          className={inputClass}
        />
        <DateInput
          placeholder="End Date"
          value={newProject.endDate}
          onChange={(e) => setNewProject({...newProject, endDate: e.target.value})}
          className={inputClass}
        />
        <input
          type="text"
          placeholder="Project Owner"
          value={newProject.owner}
          onChange={(e) => setNewProject({...newProject, owner: e.target.value})}
          className={inputClass}
        />
        <select
          aria-label="Currency"
          value={newProject.currency}
          disabled={currencyLocked}
          title={currencyLocked ? 'Currency can’t change once the project has cost categories' : undefined}
          onChange={(e) => setNewProject({...newProject, currency: e.target.value})}
          className={`${inputClass} disabled:bg-slate-100 disabled:text-slate-500`}
        >
          {Object.entries(CURRENCIES).map(([code, c]) => (
            <option key={code} value={code}>Currency: {c.label}</option>
          ))}
        </select>
        <input
          type="text"
          inputMode="decimal"
          placeholder={`Budget in ${formSymbol} (0 if free)`}
          value={newProject.budget}
          onChange={(e) => {
            if (MONEY_TYPING.test(e.target.value)) setNewProject({...newProject, budget: e.target.value});
          }}
          className={inputClass}
        />
        <p className="text-sm text-slate-500 self-center">
          Progress comes from the project’s tasks{editingId === null ? ' (add them after saving, using Tasks in Project Details)' : ''}.
        </p>
        <input
          type="text"
          inputMode="decimal"
          placeholder={`Spent so far, not itemised, in ${formSymbol} (0 if none)`}
          value={newProject.spent}
          onChange={(e) => {
            if (MONEY_TYPING.test(e.target.value)) setNewProject({...newProject, spent: e.target.value});
          }}
          className={inputClass}
        />
        <input
          type="text"
          inputMode="decimal"
          placeholder={`Hourly Rate in ${formSymbol} (for time tracking)`}
          value={newProject.hourlyRate}
          onChange={(e) => {
            if (MONEY_TYPING.test(e.target.value)) setNewProject({...newProject, hourlyRate: e.target.value});
          }}
          className={inputClass}
        />
        <input
          type="text"
          aria-label="Client name"
          placeholder="Client name (for invoices)"
          maxLength={120}
          value={newProject.clientName}
          onChange={(e) => setNewProject({...newProject, clientName: e.target.value})}
          className={inputClass}
        />
        <textarea
          aria-label="Client address"
          placeholder="Client address (for invoices, optional)"
          rows={2}
          maxLength={500}
          value={newProject.clientAddress}
          onChange={(e) => setNewProject({...newProject, clientAddress: e.target.value})}
          className={`${inputClass} md:col-span-2`}
        />
      </div>
      <div className="flex gap-4 mt-4">
        <button
          onClick={saveProject}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          {editingId === null ? 'Save Project' : 'Save Changes'}
        </button>
        <button
          onClick={closeProjectForm}
          className="bg-slate-200 text-slate-700 px-6 py-2 rounded-lg hover:bg-slate-300 transition-colors"
        >
          Cancel
        </button>
      </div>
      {currencyLocked && (
        <p className="text-slate-500 text-sm mt-3">The currency is fixed because this project already has cost categories.</p>
      )}
      {projectError && <p className="text-red-600 text-sm mt-3">{projectError}</p>}
    </div>
  );
}
