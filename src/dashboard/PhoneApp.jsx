import React from 'react';
import { UserButton, OrganizationSwitcher } from '@clerk/react';
import CostsPanel from '../CostsPanel';
import TasksPanel from '../TasksPanel';
import { InvoiceStatus } from '../InvoiceMoney';
import { PhoneShell, ProjectTitle } from '../PhoneLayout';
import { FeedbackLink, SectionFeedback } from '../Feedback';
import { SettingsLink } from '../SettingsDialog';
import GenerateInvoiceButton from './GenerateInvoiceButton';
import PhoneProjectsTab from './PhoneProjectsTab';
import { PhoneTimeTab } from './TimeTracking';

// Phone layout (below 768px wide): compact header, one section at a time, bottom tabs.
export default function PhoneApp({ d }) {
  const { organization, isAdmin, supabase, setShowSettings, projects, tasksFor, refreshTasks, categories, itemsFor, unbilledTime, billLoggedTime, refreshCostsAndTime, invoices, invoicesFor, itemInvoice, setMoneyFor, moneyOf, downloadInvoice, phoneTab, setPhoneTab, phoneProjectId, setPhoneProjectId, refreshAll } = d;
  const pickedId = projects.some(p => p.id === phoneProjectId) ? phoneProjectId : projects[0]?.id ?? null;
  const picked = projects.find(p => p.id === pickedId);
  const openIn = (tab, projectId) => { setPhoneProjectId(projectId); setPhoneTab(tab); window.scrollTo(0, 0); };
  const noProjects = <p className="text-slate-500 text-sm">No projects yet.{isAdmin ? (phoneTab === 'projects' ? ' Tap + to add one.' : ' Tap + on the Projects tab to add one.') : ''}</p>;

  const header = (
    <>
      <span className="font-bold text-lg tracking-wide text-slate-900">SQNCE</span>
      <div className="flex items-center gap-2 min-w-0">
        <div className="min-w-0 max-w-[50vw] overflow-hidden"><OrganizationSwitcher /></div>
        <FeedbackLink phone />
        {isAdmin && <SettingsLink phone onClick={() => setShowSettings(true)} />}
        <UserButton />
      </div>
    </>
  );

  const tasksTab = (
    <>
      {!picked ? (<><h1 className="text-2xl font-bold">Tasks</h1>{noProjects}</>) : (
        <>
          <ProjectTitle label="Tasks for" projects={projects} value={pickedId} onChange={setPhoneProjectId} />
          <TasksPanel key={picked.id} project={picked} tasks={tasksFor(picked.id)} isAdmin={isAdmin}
            supabase={supabase} orgId={organization.id} onChanged={refreshTasks} phone />
          <SectionFeedback section="tasks" />
        </>
      )}
    </>
  );

  const costsTab = (
    <>
      {!picked ? (<><h1 className="text-2xl font-bold">Costs</h1>{noProjects}</>) : (
        <>
          <ProjectTitle label="Costs for" projects={projects} value={pickedId} onChange={setPhoneProjectId} />
          <CostsPanel
            key={picked.id}
            phone
            project={picked}
            priceBook={d.priceBook}
            categories={categories.filter(c => c.project_id === picked.id)}
            items={itemsFor(picked.id)}
            isAdmin={isAdmin}
            supabase={supabase}
            orgId={organization.id}
            onChanged={refreshCostsAndTime}
            unbilledTime={unbilledTime.filter(t => t.project_id === picked.id)}
            onBillTime={billLoggedTime}
            invoiceButton={<GenerateInvoiceButton d={d} project={picked} />}
            invoices={invoicesFor(picked.id)}
            itemInvoice={itemInvoice}
            onDownloadInvoice={downloadInvoice}
            onOpenInvoice={(inv) => setMoneyFor(inv.id)}
            invoiceStatus={(inv) => <InvoiceStatus money={moneyOf(inv)} currency={inv.currency} />}
          />
          <SectionFeedback section="costs" />
        </>
      )}
    </>
  );

  const projectsTab = <PhoneProjectsTab d={d} openIn={openIn} noProjects={noProjects} />;
  const timeTab = <PhoneTimeTab d={d} pickedId={pickedId} />;

  return (
    <PhoneShell header={header} tab={phoneTab} onTab={setPhoneTab} onRefresh={refreshAll}>
      {{ projects: projectsTab, tasks: tasksTab, costs: costsTab, time: timeTab }[phoneTab]}
    </PhoneShell>
  );
}
