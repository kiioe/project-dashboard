import React from 'react';
import { Plus } from 'lucide-react';
import { UserButton, OrganizationSwitcher } from '@clerk/react';
import { FeedbackLink } from '../Feedback';
import { SettingsLink } from '../SettingsDialog';
import ProjectForm from './ProjectForm';
import DashboardDialogs from './DashboardDialogs';
import { TimeTrackingSection } from './TimeTracking';
import { Metrics, Timeline, BudgetChart, ProjectList, InvoicesList } from './DesktopSections';

// Desktop layout (768px wide and up): header, then every section on one page.
export default function DesktopDashboard({ d }) {
  const { isAdmin, setShowSettings, openNewProjectForm, invoices } = d;
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-800 mb-2">SQNCE</h1>
            <p className="text-slate-600">Your events: tasks, costs, time and invoices in one place</p>
          </div>
          <div className="flex items-center gap-4">
            <FeedbackLink />
            {isAdmin && <SettingsLink onClick={() => setShowSettings(true)} />}
            <OrganizationSwitcher />
            {isAdmin && (
              <button
                onClick={openNewProjectForm}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors shadow-lg"
              >
                <Plus size={20} />
                Add Project
              </button>
            )}
            <UserButton />
          </div>
        </div>

        <Metrics d={d} />

        <ProjectForm d={d} />

        <Timeline d={d} />

        <BudgetChart d={d} />

        <TimeTrackingSection d={d} />

        <ProjectList d={d} />

        <InvoicesList d={d} />
      </div>
      <DashboardDialogs d={d} />
    </div>
  );
}
