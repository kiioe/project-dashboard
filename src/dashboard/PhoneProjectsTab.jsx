import React from 'react';
import { formatMoney } from '../money';
import { AddButton, BottomSheet, phoneCard } from '../PhoneLayout';
import PhoneOverview from '../PhoneOverview';
import { InvoiceStatus } from '../InvoiceMoney';
import { SectionFeedback } from '../Feedback';
import ProjectForm from './ProjectForm';
import GenerateInvoiceButton from './GenerateInvoiceButton';

// Phone Projects tab: List (cards) or Overview, the new-project panel and the Invoices panel.
export default function PhoneProjectsTab({ d, openIn, noProjects }) {
  const { isAdmin, loading, shortDate, projects, metrics, showAddForm, editingId, openNewProjectForm, closeProjectForm, startEditing, deleteProject, confirmDeleteId, setConfirmDeleteId, deleteError, setDeleteError, getStatusColor, progressFor, tasksFor, itemsFor, spentFor, invoices, invoicesFor, setMoneyFor, moneyOf, downloadInvoice, phoneTab, phoneOpenId, setPhoneOpenId, projectSearch, setProjectSearch, projectsView, setProjectsView, invoicesOpen, setInvoicesOpen } = d;
  const q = projectSearch.trim().toLowerCase();
  const shown = q ? projects.filter(p => `${p.name} ${p.client_name || ''} ${p.owner || ''}`.toLowerCase().includes(q)) : projects;
  const counts = [
    ['Planning', projects.filter(p => p.status === 'Planning').length],
    ['In progress', metrics.inProgress],
    ['Done', metrics.completed],
  ];
  const smallBtn = 'min-h-[44px] px-3 rounded-lg text-sm font-medium';
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Projects</h1>
        <div className="flex items-center gap-2">
          {invoices.length > 0 && (
            <button onClick={() => setInvoicesOpen(true)} className={`${smallBtn} border border-slate-300 bg-white text-slate-800`}>
              Invoices ({invoices.length})
            </button>
          )}
        </div>
      </div>
      {isAdmin && <AddButton label="New project" onClick={openNewProjectForm} />}
      <BottomSheet open={showAddForm && isAdmin}
        title={editingId === null ? 'New project' : `Edit ${projects.find(p => p.id === editingId)?.name ?? 'project'}`}
        onClose={closeProjectForm}>
        <ProjectForm d={d} />
      </BottomSheet>
      <div className="grid grid-cols-2 bg-slate-200/70 rounded-xl p-1" role="group" aria-label="View">
        {[['list', 'List'], ['overview', 'Overview']].map(([id, label]) => (
          <button key={id} onClick={() => setProjectsView(id)} aria-pressed={projectsView === id}
            className={`min-h-[40px] rounded-lg text-sm ${projectsView === id ? 'bg-white font-semibold text-slate-900 shadow-sm' : 'text-slate-600'}`}>
            {label}
          </button>
        ))}
      </div>
      {projectsView === 'overview' ? (
        <>
          <PhoneOverview projects={projects} itemsFor={itemsFor} spentFor={spentFor} />
          <SectionFeedback section="overview" />
        </>
      ) : (
      <>
      <div className="grid grid-cols-3 gap-2">
        {counts.map(([label, n]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-xl px-3 py-2">
            <div className="text-xs text-slate-600">{label}</div>
            <div className="text-xl font-bold">{n}</div>
          </div>
        ))}
      </div>
      {projects.length > 3 && (
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Search projects
          <input type="search" value={projectSearch} onChange={(e) => setProjectSearch(e.target.value)}
            placeholder="Name, client or owner"
            className="min-h-[44px] px-3 border border-slate-300 rounded-lg bg-white text-base text-slate-900" />
        </label>
      )}
      {loading && <p className="text-slate-500 text-sm">Loading projects...</p>}
      {!loading && projects.length === 0 && noProjects}
      {!loading && q && shown.length === 0 && <p className="text-slate-500 text-sm">No projects match “{projectSearch}”.</p>}
      {shown.map(project => {
        const done = tasksFor(project.id).filter(t => t.done).length;
        const total = tasksFor(project.id).length;
        const open = phoneOpenId === project.id;
        return (
          <div key={project.id} className={`${phoneCard} space-y-3`}>
            <button onClick={() => setPhoneOpenId(open ? null : project.id)} aria-expanded={open}
              className="w-full text-left space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-base">{project.name}</span>
                <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(project.status)}`}>{project.status}</span>
              </div>
              <div className="text-sm text-slate-600">
                {[project.endDate && shortDate(project.endDate), `${done} of ${total} ${total === 1 ? 'task' : 'tasks'}`].filter(Boolean).join(' · ')}
              </div>
              <div className="h-2 rounded bg-slate-200" aria-hidden="true">
                <div className="h-2 rounded bg-blue-600" style={{ width: `${progressFor(project)}%` }} />
              </div>
              <div className="text-sm text-slate-600">
                {formatMoney(spentFor(project), project.currency)} spent of {formatMoney(project.budget, project.currency)}
              </div>
            </button>
            {open && (
              <div className="border-t border-slate-100 pt-3 space-y-3">
                {(project.client_name || project.owner || project.startDate) && (
                  <dl className="text-sm text-slate-600 space-y-1">
                    {project.client_name && <div><dt className="inline font-medium text-slate-700">Client: </dt><dd className="inline">{project.client_name}</dd></div>}
                    {project.owner && <div><dt className="inline font-medium text-slate-700">Owner: </dt><dd className="inline">{project.owner}</dd></div>}
                    {project.startDate && <div><dt className="inline font-medium text-slate-700">Dates: </dt><dd className="inline">{shortDate(project.startDate)} to {shortDate(project.endDate)}</dd></div>}
                  </dl>
                )}
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => openIn('tasks', project.id)} className={`${smallBtn} bg-slate-100 text-slate-800`}>Tasks</button>
                  <button onClick={() => openIn('costs', project.id)} className={`${smallBtn} bg-slate-100 text-slate-800`}>Costs</button>
                  {isAdmin && (
                    <>
                      <button onClick={() => startEditing(project)} className={`${smallBtn} bg-slate-100 text-slate-800`}>Edit</button>
                      <button onClick={() => { setConfirmDeleteId(project.id); setDeleteError(''); }} className={`${smallBtn} text-red-700`}>Delete</button>
                    </>
                  )}
                </div>
                {isAdmin && <GenerateInvoiceButton d={d} project={project} />}
                {confirmDeleteId === project.id && (
                  <div className="text-sm bg-red-50 rounded-lg p-3" role="alert">
                    <p className="text-slate-700 mb-2">
                      Delete <strong>{project.name}</strong> and all its tasks and costs? This can’t be undone.
                      {invoicesFor(project.id).length > 0 && ' Its issued invoices are kept.'}
                    </p>
                    <div className="flex gap-2">
                      <button onClick={() => deleteProject(project.id)} className={`${smallBtn} bg-red-600 text-white`}>Delete</button>
                      <button onClick={() => { setConfirmDeleteId(null); setDeleteError(''); }} className={`${smallBtn} bg-white border border-slate-300`}>Keep</button>
                    </div>
                    {deleteError && <p className="text-red-600 text-xs mt-2">{deleteError}</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      {!loading && projects.length > 0 && <SectionFeedback section="projects" />}
      </>
      )}
      <BottomSheet open={invoicesOpen} title="Invoices" onClose={() => setInvoicesOpen(false)}>
        <div>
          <p className="text-xs text-slate-500 mb-2">Newest first. Kept even if their project is deleted. Tap one for payments and credit notes.</p>
          <ul className="divide-y divide-slate-100">
            {invoices.map(inv => {
              const live = projects.find(p => p.id === inv.project_id);
              return (
                <li key={inv.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <button onClick={() => setMoneyFor(inv.id)} className="block text-left w-full" aria-label={`Open invoice ${inv.number}`}>
                      <span className="block font-medium text-sm">{inv.number} · {formatMoney(Number(inv.total), inv.currency)}</span>
                      <span className="block text-xs text-slate-500 truncate">
                        {shortDate(inv.issue_date)} · {live ? live.name : `${inv.project_name} (deleted)`}
                      </span>
                      <span className="block mt-1"><InvoiceStatus money={moneyOf(inv)} currency={inv.currency} /></span>
                    </button>
                  </span>
                  <button onClick={() => downloadInvoice(inv)} aria-label={`Download invoice ${inv.number}`}
                    className={`${smallBtn} shrink-0 text-blue-700`}>PDF</button>
                </li>
              );
            })}
          </ul>
          <SectionFeedback section="invoices" className="mt-3" />
        </div>
      </BottomSheet>
    </>
  );
}
