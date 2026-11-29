import React from 'react';
import { FileText } from 'lucide-react';

// One-click invoice for a project, at any status (admins only). Says so when there's nothing new.
export default function GenerateInvoiceButton({ d, project, compact = false }) {
  const { isAdmin, newToInvoiceFor, setInvoiceFor } = d;
  if (!isAdmin) return null;
  const count = newToInvoiceFor(project.id);
  return (
    <button
      onClick={() => setInvoiceFor(project.id)}
      disabled={count === 0}
      title={count === 0 ? 'Every cost item and all logged time is already on an invoice' : `Invoice ${count} new ${count === 1 ? 'line' : 'lines'}`}
      aria-label={`Generate invoice for ${project.name}`}
      className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg text-sm disabled:opacity-60 disabled:cursor-not-allowed ${
        compact ? 'text-blue-700 hover:text-blue-900 disabled:text-slate-500' : 'bg-white border border-blue-300 text-blue-700 px-4 py-2 hover:bg-blue-50'}`}
    >
      <FileText size={16} /> {count === 0 ? 'Nothing new to invoice' : 'Generate invoice'}
    </button>
  );
}
