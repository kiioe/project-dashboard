import InlineMoney from '../InlineMoney';
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Calendar, Pencil, Trash2, TrendingUp, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { CURRENCIES, formatMoney } from '../money';
import CostsPanel from '../CostsPanel';
import TasksPanel from '../TasksPanel';
import { InvoiceStatus } from '../InvoiceMoney';
import { SectionFeedback } from '../Feedback';
import GenerateInvoiceButton from './GenerateInvoiceButton';

// The desktop dashboard's sections, top to bottom.

// Totals across the top.
export function Metrics({ d }) {
  const { metrics } = d;
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
      <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <div className="text-slate-600 text-sm font-medium">Total Projects</div>
          <TrendingUp className="text-blue-500" size={20} />
        </div>
        <div className="text-3xl font-bold text-slate-800">{metrics.total}</div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <div className="text-slate-600 text-sm font-medium">In Progress</div>
          <Clock className="text-yellow-500" size={20} />
        </div>
        <div className="text-3xl font-bold text-slate-800">{metrics.inProgress}</div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <div className="text-slate-600 text-sm font-medium">Completed</div>
          <CheckCircle className="text-green-500" size={20} />
        </div>
        <div className="text-3xl font-bold text-slate-800">{metrics.completed}</div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <div className="text-slate-600 text-sm font-medium">Avg Progress</div>
          <AlertCircle className="text-purple-500" size={20} />
        </div>
        <div className="text-3xl font-bold text-slate-800">{metrics.avgProgress.toFixed(0)}%</div>
      </div>
    </div>
  );
}

// Project timeline (Gantt).
export function Timeline({ d }) {
  const { loading, fd, projects, getDaysRemaining, getGanttPosition, progressFor } = d;
  return (
    <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200 mb-8">
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
        <Calendar size={24} />
        Project Timeline
      </h2>
      <div className="overflow-x-auto">
        <div className="min-w-full">
          {loading && <p className="text-slate-500 text-sm">Loading projects...</p>}
          {!loading && projects.length === 0 && (
            <p className="text-slate-500 text-sm">No projects yet — add your first one above.</p>
          )}
          {!loading && projects.map((project) => {
            const position = getGanttPosition(project.startDate, project.endDate);
            return (
              <div key={project.id} className="mb-4">
                <div className="flex items-center mb-1">
                  <div className="w-48 text-sm font-medium text-slate-700 truncate">
                    {project.name}
                  </div>
                  <div className="flex-1 relative h-10 bg-slate-100 rounded-lg">
                    <div
                      className="absolute h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg flex items-center justify-center text-white text-xs font-medium shadow-md"
                      style={position}
                    >
                      {progressFor(project)}%
                    </div>
                  </div>
                </div>
                <div className="flex items-center ml-48 text-xs text-slate-500">
                  {fd(project.startDate)} → {fd(project.endDate)}
                  <span className="ml-4 text-slate-600">
                    {getDaysRemaining(project.endDate) > 0
                      ? `${getDaysRemaining(project.endDate)} days remaining`
                      : 'Overdue'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!loading && projects.length > 0 && <SectionFeedback section="timeline" className="mt-4" />}
    </div>
  );
}

// Budget Overview, one currency at a time.
export function BudgetChart({ d }) {
  const { projects, chartCurrency, setChartCurrency, budgetData, projectCountFor } = d;
  return (
    <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200 mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-bold text-slate-800">Budget Overview</h2>
        <div className="flex gap-2" role="group" aria-label="Show projects in currency">
          {Object.entries(CURRENCIES).map(([code, c]) => (
            <button
              key={code}
              onClick={() => setChartCurrency(code)}
              aria-pressed={chartCurrency === code}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                chartCurrency === code
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {c.label} · {projectCountFor(code)}
            </button>
          ))}
        </div>
      </div>
      {budgetData.length === 0 ? (
        <p className="text-slate-500 text-sm">No projects in {chartCurrency} yet.</p>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={budgetData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis width={80} tickFormatter={(v) => formatMoney(v, chartCurrency)} />
            <Tooltip formatter={(v) => formatMoney(v, chartCurrency)} />
            <Legend />
            <Bar dataKey="Budget" fill="#3b82f6" />
            <Bar dataKey="Spent" fill="#10b981" />
          </BarChart>
        </ResponsiveContainer>
      )}
      {projects.length > 0 && <SectionFeedback section="budget" className="mt-4" />}
    </div>
  );
}

// Project Details table, with each project’s tasks and costs.
export function ProjectList({ d }) {
  const { organization, isAdmin, supabase, projects, startEditing, deleteProject, confirmDeleteId, setConfirmDeleteId, deleteError, setDeleteError, getStatusColor, progressFor, tasksFor, refreshTasks, openTasksFor, setOpenTasksFor, categories, itemsFor, spentFor, unbilledTime, billLoggedTime, refreshCostsAndTime, openCostsFor, setOpenCostsFor, invoices, invoicesFor, itemInvoice, setMoneyFor, moneyOf, downloadInvoice } = d;
  return (
    <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200">
      <h2 className="text-xl font-bold text-slate-800 mb-4">Project Details</h2>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Project</th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Owner</th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Status</th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Progress</th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Spent / Budget</th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Details</th>
              {isAdmin && <th className="text-left py-3 px-4 text-sm font-semibold text-slate-700">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <React.Fragment key={project.id}>
              <tr className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-3 px-4 text-sm text-slate-800 font-medium">{project.name}</td>
                <td className="py-3 px-4 text-sm text-slate-600">{project.owner}</td>
                <td className="py-3 px-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(project.status)}`}>
                    {project.status}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-slate-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${progressFor(project)}%` }}
                      />
                    </div>
                    <span className="text-sm text-slate-600 w-12">{progressFor(project)}%</span>
                  </div>
                </td>
                <td className="py-3 px-4 text-sm text-slate-600">
                  {formatMoney(spentFor(project), project.currency)} /{' '}
                  <InlineMoney value={project.budget} display={formatMoney(project.budget, project.currency)} label={`budget of ${project.name}`}
                    canEdit={isAdmin} onSave={(budget) => d.updateProject(project.id, { budget })} />
                </td>
                <td className="py-3 px-4">
                  <div className="flex flex-col items-start gap-1">
                    <button
                      onClick={() => setOpenTasksFor(openTasksFor === project.id ? null : project.id)}
                      aria-expanded={openTasksFor === project.id}
                      className="text-sm text-blue-700 hover:text-blue-900 whitespace-nowrap"
                    >
                      {openTasksFor === project.id
                        ? 'Hide tasks'
                        : `Tasks (${tasksFor(project.id).filter(t => t.done).length}/${tasksFor(project.id).length})`}
                    </button>
                    <button
                      onClick={() => setOpenCostsFor(openCostsFor === project.id ? null : project.id)}
                      aria-expanded={openCostsFor === project.id}
                      className="text-sm text-blue-700 hover:text-blue-900 whitespace-nowrap"
                    >
                      {openCostsFor === project.id ? 'Hide costs' : `Costs (${itemsFor(project.id).length})`}
                    </button>
                  </div>
                </td>
                {isAdmin && (
                  <td className="py-3 px-4">
                    {confirmDeleteId === project.id ? (
                      <div className="text-sm min-w-[12rem]" role="alert">
                        <p className="text-slate-700 mb-1">
                          Delete <strong>{project.name}</strong>
                          {(() => {
                            const hasCosts = itemsFor(project.id).length > 0 || categories.some(c => c.project_id === project.id);
                            const hasTasks = tasksFor(project.id).length > 0;
                            return hasCosts && hasTasks ? ' and all its tasks and costs' : hasCosts ? ' and all its costs' : hasTasks ? ' and all its tasks' : '';
                          })()}? This can’t be undone.
                          {invoicesFor(project.id).length > 0 && ' Its issued invoices are kept (see Invoices below).'}
                        </p>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => deleteProject(project.id)}
                            className="text-red-700 font-semibold hover:underline"
                          >
                            Delete
                          </button>
                          <button
                            onClick={() => { setConfirmDeleteId(null); setDeleteError(''); }}
                            className="text-slate-600 hover:underline"
                          >
                            Keep
                          </button>
                        </div>
                        {deleteError && <p className="text-red-600 text-xs mt-1">{deleteError}</p>}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <GenerateInvoiceButton d={d} project={project} compact />
                        <button
                          onClick={() => startEditing(project)}
                          aria-label={`Edit ${project.name}`}
                          title="Edit project"
                          className="text-blue-600 hover:text-blue-800 transition-colors"
                        >
                          <Pencil size={18} />
                        </button>
                        <button
                          onClick={() => { setConfirmDeleteId(project.id); setDeleteError(''); }}
                          aria-label={`Delete ${project.name}`}
                          title="Delete project"
                          className="text-red-600 hover:text-red-800 transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
              {openTasksFor === project.id && (
                <tr className="border-b border-slate-100">
                  <td colSpan={isAdmin ? 7 : 6} className="p-4">
                    <h3 className="text-sm font-semibold text-slate-700 mb-2">Tasks: {project.name}</h3>
                    <TasksPanel
                      project={project}
                      tasks={tasksFor(project.id)}
                      isAdmin={isAdmin}
                      supabase={supabase}
                      orgId={organization.id}
                      onChanged={refreshTasks}
                    />
                    <SectionFeedback section="tasks" className="mt-4" />
                  </td>
                </tr>
              )}
              {openCostsFor === project.id && (
                <tr className="border-b border-slate-100">
                  <td colSpan={isAdmin ? 7 : 6} className="p-4">
                    <CostsPanel
                      project={project}
                      priceBook={d.priceBook}
                      categories={categories.filter(c => c.project_id === project.id)}
                      items={itemsFor(project.id)}
                      isAdmin={isAdmin}
                      supabase={supabase}
                      orgId={organization.id}
                      onChanged={refreshCostsAndTime}
                      unbilledTime={unbilledTime.filter(t => t.project_id === project.id)}
                      onBillTime={billLoggedTime}
                      invoiceButton={<GenerateInvoiceButton d={d} project={project} />}
                      invoices={invoicesFor(project.id)}
                      itemInvoice={itemInvoice}
                      onDownloadInvoice={downloadInvoice}
          onOpenInvoice={(inv) => setMoneyFor(inv.id)}
          invoiceStatus={(inv) => <InvoiceStatus money={moneyOf(inv)} currency={inv.currency} />}
                    />
                    <SectionFeedback section="costs" className="mt-4" />
                  </td>
                </tr>
              )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {projects.length > 0 && <SectionFeedback section="projects" className="mt-4" />}
    </div>
  );
}

// Every issued invoice, kept for audit even after its project is deleted.
export function InvoicesList({ d }) {
  const { isAdmin, fd, projects, invoices, setMoneyFor, moneyOf, downloadInvoice } = d;
  if (invoices.length === 0) return null;
  return (
    <div className="bg-white p-6 rounded-xl shadow-md border border-slate-200 mt-8">
      <h2 className="text-xl font-bold text-slate-800 mb-1">Invoices</h2>
      <p className="text-sm text-slate-500 mb-4">Every issued invoice, newest first. Invoices are kept even if their project is deleted. An issued invoice is never changed: record payments, or reduce or cancel it with a credit note.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-700">
              <th className="py-2 px-4 font-semibold">Number</th>
              <th className="py-2 px-4 font-semibold">Issued</th>
              <th className="py-2 px-4 font-semibold">Project</th>
              <th className="py-2 px-4 font-semibold">Client</th>
              <th className="py-2 px-4 font-semibold text-right">Total</th>
              <th className="py-2 px-4 font-semibold">Status</th>
              <th className="py-2 px-4"></th>
            </tr>
          </thead>
          <tbody>
            {invoices.map(inv => {
              const live = projects.find(p => p.id === inv.project_id);
              return (
                <tr key={inv.id} className="border-b border-slate-100">
                  <td className="py-2 px-4 font-medium text-slate-800">{inv.number}</td>
                  <td className="py-2 px-4 text-slate-600 whitespace-nowrap">{fd(inv.issue_date)}</td>
                  <td className="py-2 px-4 text-slate-600">
                    {live ? live.name : inv.project_name}
                    {!live && <span className="ml-2 text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">Project deleted</span>}
                  </td>
                  <td className="py-2 px-4 text-slate-600">{inv.client_name}</td>
                  <td className="py-2 px-4 text-right font-medium text-slate-800">{formatMoney(Number(inv.total), inv.currency)}</td>
                  <td className="py-2 px-4"><InvoiceStatus money={moneyOf(inv)} currency={inv.currency} /></td>
                  <td className="py-2 px-4 text-right whitespace-nowrap">
                    <button onClick={() => setMoneyFor(inv.id)} aria-label={`Payments and credit notes for ${inv.number}`}
                      className="text-blue-700 hover:text-blue-900 mr-4">{isAdmin ? 'Payments & credits' : 'Details'}</button>
                    <button onClick={() => downloadInvoice(inv)} aria-label={`Download invoice ${inv.number}`} title="Download PDF"
                      className="text-blue-700 hover:text-blue-900">Download</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <SectionFeedback section="invoices" className="mt-4" />
    </div>
  );
}
