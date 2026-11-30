import React from 'react';
import InvoiceDialog from '../InvoiceDialog';
import InvoiceMoneyDialog from '../InvoiceMoney';
import SettingsDialog from '../SettingsDialog';

// Dialogs that open over either layout: invoice preview, payments & credit notes, Settings.
export default function DashboardDialogs({ d }) {
  const { organization, isAdmin, supabase, isPhone, dateFormat, setDateFormat, showSettings, setShowSettings, projects, projectName, categories, unbilledTime, invoices, invoiceItems, uninvoicedItemsFor, unbilledTimeFor, invoiceFor, setInvoiceFor, moneyFor, setMoneyFor, moneyOf, invoiceProjectName, refreshAfterInvoice } = d;
  return (
    <>
      {invoiceFor !== null && isAdmin && projects.some(p => p.id === invoiceFor) && (
        <InvoiceDialog
          project={projects.find(p => p.id === invoiceFor)}
          categories={categories.filter(c => c.project_id === invoiceFor)}
          items={uninvoicedItemsFor(invoiceFor)}
          unbilledTime={unbilledTimeFor(invoiceFor)}
          supabase={supabase}
          orgId={organization.id}
          onIssued={refreshAfterInvoice}
          fallbackSeller={{ business_name: organization.name || '', email: d.user?.primaryEmailAddress?.emailAddress || '' }}
          onClose={() => setInvoiceFor(null)}
        />
      )}
      {moneyFor !== null && invoices.some(i => i.id === moneyFor) && (() => {
        const inv = invoices.find(i => i.id === moneyFor);
        return (
          <InvoiceMoneyDialog
            invoice={inv}
            money={moneyOf(inv)}
            lines={invoiceItems}
            {...invoiceMoneyRows}
            projectName={invoiceProjectName(inv)}
            isAdmin={isAdmin}
            supabase={supabase}
            dateFormat={dateFormat}
            onChanged={refreshAfterInvoice}
            onClose={() => setMoneyFor(null)}
          />
        );
      })()}
      {showSettings && isAdmin && (
        <SettingsDialog
          supabase={supabase}
          orgId={organization.id}
          phone={isPhone}
          onDateFormatChange={setDateFormat}
          onHourlyRateChange={d.setDefaultHourlyRate}
          priceCount={d.priceBook.length}
          priceRaises={d.priceRaises}
          onPricesChanged={d.refreshOrgSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  );
}
