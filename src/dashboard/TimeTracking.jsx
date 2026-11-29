import React from 'react';
import { Clock, Pencil, Trash2 } from 'lucide-react';
import { HOURS_TYPING } from '../money';
import { DateInput } from '../dates';
import { AddButton, BottomSheet, phoneCard } from '../PhoneLayout';
import { SectionFeedback } from '../Feedback';

// Time Tracking (admins only): log time, the list of entries, editing your own unbilled ones.

// Log time form (desktop section, or the phone's slide-up panel).
export function TimeForm({ d }) {
  const { inputClass, projects, newEntry, setNewEntry, timeError, addTimeEntry } = d;
  return (
    <>
      {projects.length === 0 ? (
        <p className="text-slate-500 text-sm">Add a project first, then you can log time against it.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <select
            value={newEntry.projectId}
            onChange={(e) => setNewEntry({...newEntry, projectId: e.target.value})}
            className={inputClass}
          >
            <option value="">Select project</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <DateInput
            value={newEntry.date}
            onChange={(e) => setNewEntry({...newEntry, date: e.target.value})}
            className={inputClass}
          />
          <input
            type="text"
            inputMode="decimal"
            placeholder="Hours"
            value={newEntry.hours}
            onChange={(e) => {
              if (HOURS_TYPING.test(e.target.value)) setNewEntry({...newEntry, hours: e.target.value});
            }}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Note (optional)"
            value={newEntry.note}
            onChange={(e) => setNewEntry({...newEntry, note: e.target.value})}
            className={inputClass}
          />
          <button
            onClick={addTimeEntry}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Log Time
          </button>
        </div>
      )}

      {timeError && <p className="text-red-600 text-sm mt-3">{timeError}</p>}
    </>
  );
}

// Editing an entry in place.
export function EntryEditFields({ d, entry }) {
  const { inputClass, projects, editingEntry, setEditingEntry, entryError, setEntryError, saveTimeEntry } = d;
  return (
    <>
    <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
      <DateInput
        aria-label="Entry date"
        value={editingEntry.date}
        onChange={(e) => setEditingEntry({ ...editingEntry, date: e.target.value })}
        className={inputClass}
      />
      <select
        aria-label="Entry project"
        value={editingEntry.projectId}
        onChange={(e) => setEditingEntry({ ...editingEntry, projectId: e.target.value })}
        className={inputClass}
      >
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input
        type="text"
        inputMode="decimal"
        aria-label="Entry hours"
        placeholder="Hours"
        value={editingEntry.hours}
        onChange={(e) => {
          if (HOURS_TYPING.test(e.target.value)) setEditingEntry({ ...editingEntry, hours: e.target.value });
        }}
        className={inputClass}
      />
      <input
        type="text"
        aria-label="Entry note"
        placeholder="Note (optional)"
        value={editingEntry.note}
        onChange={(e) => setEditingEntry({ ...editingEntry, note: e.target.value })}
        className={inputClass}
      />
      <div className="flex gap-2">
        <button onClick={saveTimeEntry} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700">
          Save
        </button>
        <button onClick={() => { setEditingEntry(null); setEntryError(''); }} className="bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm hover:bg-slate-300">
          Cancel
        </button>
      </div>
    </div>
    {String(editingEntry.projectId) !== String(entry.project_id) && (
      <p className="text-slate-500 text-xs mt-2">Moving these hours to another project uses that project’s hourly rate.</p>
    )}
    {entryError && <p className="text-red-600 text-sm mt-2" role="alert">{entryError}</p>}
    </>
  );
}

// Billed badge, or edit / delete for your own unbilled entries.
export function EntryActions({ d, entry }) {
  const { user, fd, deleteTimeEntry, startEditingEntry } = d;
  return (
    <>
    {entry.cost_item_id ? (
      <span
        className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"
        title="These hours are on a cost item. Edit that item in the project's Costs, or delete it to unbill and edit these hours."
      >
        Billed
      </span>
    ) : entry.user_id === user.id && (
      <div className="flex items-center gap-3">
        <button
          onClick={() => startEditingEntry(entry)}
          aria-label={`Edit time entry ${fd(entry.entry_date)}, ${Number(entry.hours)} h`}
          title="Edit time entry"
          className="text-blue-600 hover:text-blue-800 transition-colors"
        >
          <Pencil size={18} />
        </button>
        <button
          onClick={() => deleteTimeEntry(entry.id)}
          aria-label="Delete time entry"
          title="Delete time entry"
          className="text-red-600 hover:text-red-800 transition-colors"
        >
          <Trash2 size={18} />
        </button>
      </div>
    )}
    </>
  );
}

const hoursText = (h) => `${Number(h.toFixed(2))} h`;

// Filters for the list: one project or all, and a date range. Changing them starts again from the newest 50.
export function TimeFilters({ d, phone = false }) {
  const { projects, timeFilter, setTimeFilter, timeFiltered, timeRangeBad, inputClass } = d;
  const set = (k, v) => setTimeFilter({ ...timeFilter, [k]: v });
  const field = phone ? 'min-h-[44px] px-3 border border-slate-300 rounded-lg bg-white text-base w-full' : inputClass;
  return (
    <div>
      <div className={phone ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 md:grid-cols-4 gap-4 items-start'}>
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Project
          <select value={timeFilter.projectId} onChange={(e) => set('projectId', e.target.value)} className={field}>
            <option value="">All projects</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          From
          <DateInput aria-label="From date" value={timeFilter.from} onChange={(e) => set('from', e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          To
          <DateInput aria-label="To date" value={timeFilter.to} onChange={(e) => set('to', e.target.value)} className={field} />
        </label>
        {timeFiltered && (
          <button onClick={() => setTimeFilter({ projectId: '', from: '', to: '' })}
            className={`text-sm text-blue-700 hover:text-blue-900 ${phone ? 'min-h-[44px] text-left' : 'md:mt-8 text-left'}`}>
            Clear filters
          </button>
        )}
      </div>
      {timeRangeBad && <p className="text-red-600 text-sm mt-2" role="alert">The “To” date is before the “From” date.</p>}
    </div>
  );
}

// "12.5 h in 37 entries" for everything that matches, not just the entries shown.
export function TimeTotal({ d, className = '' }) {
  const { timeCount, timeTotalHours, timeFiltered } = d;
  if (timeCount === 0) return null;
  return (
    <p className={`text-sm text-slate-600 ${className}`}>
      <span className="font-semibold text-slate-800">{hoursText(timeTotalHours)}</span> in {timeCount} {timeCount === 1 ? 'entry' : 'entries'}{timeFiltered ? '' : ' in all'}
    </p>
  );
}

// Loads the next 50 under the list.
export function ShowMoreTime({ d, phone = false }) {
  const { timeEntries, timeCount, showMoreTime } = d;
  if (timeEntries.length >= timeCount) return null;
  return (
    <div className={`flex items-center gap-3 ${phone ? 'justify-center' : ''} mt-4`}>
      <button onClick={showMoreTime}
        className={`border border-slate-300 bg-white text-slate-800 rounded-lg text-sm font-medium hover:bg-slate-50 ${phone ? 'min-h-[44px] px-4' : 'px-4 py-2'}`}>
        Show more
      </button>
      <span className="text-xs text-slate-500">Showing {timeEntries.length} of {timeCount}</span>
    </div>
  );
}

const emptyText = (d, phone) => d.timeFiltered
  ? 'No time matches these filters.'
  : phone ? 'No time logged yet. Tap + to log some.' : 'No time logged yet.';

// Desktop section.
export function TimeTrackingSection({ d }) {
  const { user, isAdmin, fd, projectName, timeEntries, editingEntry } = d;
  if (!isAdmin) return null;
  return (
    <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200 mb-8">
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
        <Clock size={24} />
        Time Tracking
      </h2>

      <TimeForm d={d} />

      <div className="mt-6 pt-6 border-t border-slate-100">
        <TimeFilters d={d} />
        <TimeTotal d={d} className="mt-4" />
      </div>

      <div className="overflow-x-auto mt-2">
        {timeEntries.length === 0 ? (
          <p className="text-slate-500 text-sm mt-2">{emptyText(d, false)}</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Date</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Project</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Hours</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Note</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">By</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700"></th>
              </tr>
            </thead>
            <tbody>
              {timeEntries.map((entry) => editingEntry?.id === entry.id ? (
                <tr key={entry.id} className="border-b border-slate-100 bg-blue-50/40">
                  <td colSpan={6} className="py-3 px-4">
                    <EntryEditFields d={d} entry={entry} />
                  </td>
                </tr>
              ) : (
                <tr key={entry.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 px-4 text-sm text-slate-600 whitespace-nowrap">{fd(entry.entry_date, 'numeric')}</td>
                  <td className="py-3 px-4 text-sm text-slate-800 font-medium">{projectName(entry.project_id)}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{Number(entry.hours)}h</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{entry.note}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">
                    {entry.user_id === user.id ? 'You' : 'Teammate'}
                  </td>
                  <td className="py-3 px-4">
                    <EntryActions d={d} entry={entry} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <ShowMoreTime d={d} />
      <SectionFeedback section="time" className="mt-4" />
    </div>
  );
}

// Phone Time tab.
export function PhoneTimeTab({ d, pickedId }) {
  const { user, isAdmin, shortDate, projectName, timeEntries, newEntry, setNewEntry, setTimeError, editingEntry, timeSheetOpen, setTimeSheetOpen, timeFiltered } = d;
  return (
    <>
      <h1 className="text-2xl font-bold">Time</h1>
      {!isAdmin ? (
        <p className="text-slate-500 text-sm">Time tracking is for organisation admins at the moment.</p>
      ) : (
        <>
          <AddButton label="Log time" onClick={() => {
            setTimeError('');
            if (!newEntry.projectId && pickedId != null) setNewEntry({ ...newEntry, projectId: String(pickedId) });
            setTimeSheetOpen(true);
          }} />
          <BottomSheet open={timeSheetOpen} title="Log time" onClose={() => setTimeSheetOpen(false)}>
            <TimeForm d={d} />
          </BottomSheet>
          <details className={phoneCard} open={timeFiltered || undefined}>
            <summary className="min-h-[24px] text-sm font-medium text-slate-800 cursor-pointer">
              Filter{timeFiltered ? ' (on)' : ''}
            </summary>
            <div className="mt-3"><TimeFilters d={d} phone /></div>
          </details>
          <TimeTotal d={d} />
          {timeEntries.length === 0 ? (
            <p className="text-slate-500 text-sm">{emptyText(d, true)}</p>
          ) : (
            <ul className={`${phoneCard} p-0 divide-y divide-slate-100`}>
              {timeEntries.map(entry => (
                <li key={entry.id} className="px-4 py-3">
                  {editingEntry?.id === entry.id ? <EntryEditFields d={d} entry={entry} /> : (
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{entry.note || 'No note'}</span>
                        <span className="block text-xs text-slate-500">
                          {projectName(entry.project_id)} · {shortDate(entry.entry_date)}{entry.user_id === user.id ? '' : ' · Teammate'}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-sm font-semibold">{Number(entry.hours).toFixed(2)} h</span>
                        <span className="flex items-center gap-3"><EntryActions d={d} entry={entry} /></span>
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <ShowMoreTime d={d} phone />
          <SectionFeedback section="time" />
        </>
      )}
    </>
  );
}
