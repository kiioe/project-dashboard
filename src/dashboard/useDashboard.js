import { useState, useEffect, useMemo } from 'react';
import { buildPriceBook } from '../prices';
import { useUser, useSession, useOrganization } from '@clerk/react';
import { createClient } from '@supabase/supabase-js';
import { parseMoney, CURRENCIES, DEFAULT_CURRENCY, sumMoney, parseHours } from '../money';
import { itemTotals } from '../CostsPanel';
import { taskProgress } from '../TasksPanel';
import { downloadIssuedInvoice } from '../invoicePdf';
import { invoiceMoney } from '../InvoiceMoney';
import { useIsPhone } from '../PhoneLayout';
import { DEFAULT_DATE_FORMAT, DATE_FORMATS, formatDate } from '../dates';

// All the dashboard's data and actions, shared by the desktop and phone layouts.
// Screens receive the returned object as `d`.

function useSupabaseClient() {
  const { session } = useSession();
  return createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY,
    { accessToken: async () => session?.getToken() ?? null }
  );
}

const todayStr = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};


const emptyProject = {
  name: '',
  status: 'Planning',
  startDate: '',
  endDate: '',
  owner: '',
  budget: '',
  spent: '',
  hourlyRate: '',
  currency: DEFAULT_CURRENCY,
  clientName: '',
  clientAddress: ''
};

export default function useDashboard() {
  const { user } = useUser();
  const { organization, membership } = useOrganization();
  const isAdmin = membership?.role === 'org:admin';
  const supabase = useSupabaseClient();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [timeEntries, setTimeEntries] = useState([]);
  const [timeError, setTimeError] = useState('');
  const [newEntry, setNewEntry] = useState({
    projectId: '',
    date: todayStr(),
    hours: '',
    note: ''
  });

  const [categories, setCategories] = useState([]);
  const [costItems, setCostItems] = useState([]);
  const [unbilledTime, setUnbilledTime] = useState([]); // time entries not yet billed (admins only)
  const [openCostsFor, setOpenCostsFor] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [openTasksFor, setOpenTasksFor] = useState(null);
  const [invoiceFor, setInvoiceFor] = useState(null); // project id with the invoice dialog open
  const [invoices, setInvoices] = useState([]); // issued invoices
  const [invoiceItems, setInvoiceItems] = useState([]); // the lines on them
  const [invoiceMoneyRows, setInvoiceMoneyRows] = useState({ payments: [], creditNotes: [], creditNoteItems: [], refunds: [] });
  const [moneyFor, setMoneyFor] = useState(null); // invoice id with its payments / credit notes panel open
  const [dateFormat, setDateFormat] = useState(DEFAULT_DATE_FORMAT); // organisation's date format
  const fd = (iso, style) => formatDate(iso, style, dateFormat);
  const [defaultHourlyRate, setDefaultHourlyRate] = useState(null); // Settings, Rates and prices
  const [priceRaises, setPriceRaises] = useState([]); // raises of all saved prices, oldest first
  const [showSettings, setShowSettings] = useState(false); // organisation Settings (admins only)
  const shortDate = (iso) => fd(iso, 'weekday');

  useEffect(() => {
    if (organization) {
      fetchProjects();
      fetchCosts();
      fetchTasks();
      fetchInvoices();
      fetchDateFormat();
      // Time Tracking loads in its own effect (below), which also reruns when its filters change.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, isAdmin]);

  // The organisation's date format (UK unless an admin chose US). No row yet means UK.
  const fetchDateFormat = async () => {
    const { data } = await supabase.from('org_settings').select('*').eq('org_id', organization.id).maybeSingle();
    setDateFormat(DATE_FORMATS[data?.date_format] ? data.date_format : DEFAULT_DATE_FORMAT);
    setDefaultHourlyRate(data?.default_hourly_rate == null ? null : Number(data.default_hourly_rate));
    const raises = await supabase.from('price_raises').select('*').eq('org_id', organization.id).order('raised_at', { ascending: true });
    setPriceRaises(raises.error ? [] : raises.data);
  };

  const fetchProjects = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('org_id', organization.id)
      .order('id', { ascending: true });
    if (!error) {
      setProjects(data.map(p => ({
        ...p,
        budget: Number(p.budget),
        spent: Number(p.spent),
        currency: CURRENCIES[p.currency] ? p.currency : DEFAULT_CURRENCY,
        startDate: p.start_date,
        endDate: p.end_date
      })));
    }
    setLoading(false);
  };

  // Cost categories and items for every project in the organisation.
  const fetchCosts = async () => {
    const [cats, its] = await Promise.all([
      supabase.from('project_categories').select('*').eq('org_id', organization.id).order('id', { ascending: true }),
      supabase.from('cost_items').select('*').eq('org_id', organization.id).order('id', { ascending: true })
    ]);
    if (!cats.error) setCategories(cats.data.map(c => ({ ...c, budget: Number(c.budget) })));
    if (!its.error) {
      setCostItems(its.data.map(i => ({
        ...i,
        quantity: Number(i.quantity),
        unit_cost: Number(i.unit_cost),
        total: Number(i.total)
      })));
    }
    if (isAdmin) fetchUnbilledTime();
  };

  // Issued invoices and their lines. A cost item on an issued invoice isn't offered again.
  const fetchInvoices = async () => {
    const [inv, lines] = await Promise.all([
      supabase.from('invoices').select('*').eq('org_id', organization.id).order('id', { ascending: false }),
      supabase.from('invoice_items').select('*').eq('org_id', organization.id)
    ]);
    if (!inv.error) setInvoices(inv.data);
    if (!lines.error) setInvoiceItems(lines.data);
    // Payments, credit notes and refunds (supabase/credit-notes.sql). Missing tables just mean none yet.
    const [pay, cn, cni, ref] = await Promise.all(['invoice_payments', 'credit_notes', 'credit_note_items', 'refunds']
      .map(t => supabase.from(t).select('*').eq('org_id', organization.id).order('id')));
    setInvoiceMoneyRows({
      payments: pay.error ? [] : pay.data,
      creditNotes: cn.error ? [] : cn.data,
      creditNoteItems: cni.error ? [] : cni.data,
      refunds: ref.error ? [] : ref.data
    });
  };
  const moneyOf = (inv) => invoiceMoney(inv, invoiceMoneyRows);
  const invoiceProjectName = (inv) => projects.find(p => p.id === inv.project_id)?.name || inv.project_name || '';
  const invoicesFor = (projectId) => invoices.filter(i => i.project_id === projectId);
  const invoicedItemIds = new Set(invoiceItems.map(l => l.cost_item_id).filter(Boolean));
  // Which issued invoice each cost item is on (shown when someone tries to delete it).
  const itemInvoice = new Map(invoiceItems.filter(l => l.cost_item_id)
    .map(l => [l.cost_item_id, invoices.find(i => i.id === l.invoice_id)]).filter(([, inv]) => inv));
  const uninvoicedItemsFor = (projectId) => costItems.filter(i => i.project_id === projectId && !invoicedItemIds.has(i.id));
  const unbilledTimeFor = (projectId) => unbilledTime.filter(t => t.project_id === projectId);
  // How many things a new invoice would pick up: cost items not yet invoiced, plus unbilled logged time.
  const newToInvoiceFor = (projectId) => uninvoicedItemsFor(projectId).length + unbilledTimeFor(projectId).length;
  const downloadInvoice = (invoice) =>
    downloadIssuedInvoice(invoice, invoiceItems, projects.find(p => p.id === invoice.project_id)?.name || invoice.project_name || '', dateFormat);
  // After an invoice is issued: it may have billed logged time and saved the client details.
  const refreshAfterInvoice = async () => {
    await Promise.all([fetchInvoices(), fetchCosts(), fetchProjects()]);
    if (isAdmin) fetchTimeEntries();
  };

  // Tasks for every project in the organisation. A project's progress comes only from its tasks.
  const fetchTasks = async () => {
    const { data, error } = await supabase
      .from('project_tasks')
      .select('*')
      .eq('org_id', organization.id)
      .order('id', { ascending: true });
    if (!error) setTasks(data);
  };
  const tasksFor = (projectId) => tasks.filter(t => t.project_id === projectId);
  // Shown progress uses the task list straight away; the database stores the same figure on the project.
  const progressFor = (project) => taskProgress(tasksFor(project.id));
  const refreshTasks = async () => {
    await fetchTasks();
    fetchProjects();
  };

  // Every unbilled time entry (not limited like the Time Tracking list), so billing totals are complete.
  const fetchUnbilledTime = async () => {
    const { data, error } = await supabase
      .from('time_entries')
      .select('id, project_id, hours, hourly_rate, entry_date, note')
      .order('entry_date', { ascending: true })
      .eq('org_id', organization.id)
      .is('cost_item_id', null);
    if (!error) {
      setUnbilledTime(data.map(t => ({ ...t, hours: Number(t.hours), hourly_rate: Number(t.hourly_rate) || 0 })));
    }
  };

  // Turns chosen unbilled hours into a cost item (done by the database in one step).
  // With no category chosen, the database uses the project's Staffing category, creating it if needed.
  const billLoggedTime = async ({ projectId, entryIds, categoryId, status }) => {
    const { error } = await supabase.rpc('bill_logged_time', {
      p_project_id: projectId,
      p_entry_ids: entryIds,
      p_category_id: categoryId,
      p_status: status
    });
    await Promise.all([fetchCosts(), fetchTimeEntries()]);
    return error ? (error.message || 'Could not bill the logged time. Please try again.') : null;
  };

  // Cost changes can bill or unbill hours, so refresh the Time Tracking list too.
  const refreshCostsAndTime = async () => {
    await fetchCosts();
    if (isAdmin) fetchTimeEntries();
  };

  // Time Tracking list: newest first, TIME_PAGE at a time ("Show more" adds another page),
  // narrowed by the filters. The total hours cover every matching entry, not just those shown.
  const TIME_PAGE = 50;
  const [timeFilter, setTimeFilterState] = useState({ projectId: '', from: '', to: '' });
  const [timeLimit, setTimeLimit] = useState(TIME_PAGE);
  const [timeCount, setTimeCount] = useState(0); // matching entries in all
  const [timeTotalHours, setTimeTotalHours] = useState(0);
  const timeRangeBad = !!(timeFilter.from && timeFilter.to && timeFilter.to < timeFilter.from);
  const timeFiltered = !!(timeFilter.projectId || timeFilter.from || timeFilter.to);
  const setTimeFilter = (f) => { setTimeFilterState(f); setTimeLimit(TIME_PAGE); };
  const showMoreTime = () => setTimeLimit(timeLimit + TIME_PAGE);

  const filteredTime = (columns, options) => {
    let q = supabase.from('time_entries').select(columns, options).eq('org_id', organization.id);
    if (timeFilter.projectId) q = q.eq('project_id', Number(timeFilter.projectId));
    if (timeFilter.from) q = q.gte('entry_date', timeFilter.from);
    if (timeFilter.to) q = q.lte('entry_date', timeFilter.to);
    return q;
  };

  const fetchTimeEntries = async () => {
    if (timeRangeBad) {
      setTimeEntries([]); setTimeCount(0); setTimeTotalHours(0);
      return;
    }
    const { data, error, count } = await filteredTime('*', { count: 'exact' })
      .order('entry_date', { ascending: false })
      .order('id', { ascending: false })
      .limit(timeLimit);
    if (!error) {
      setTimeEntries(data);
      setTimeCount(count ?? data.length);
    }
    // Total hours, read 1,000 rows at a time (the most Supabase returns in one go), added in hundredths.
    let hundredths = 0;
    for (let start = 0; ; start += 1000) {
      const page = await filteredTime('hours').order('id').range(start, start + 999);
      if (page.error) return;
      page.data.forEach(t => { hundredths += Math.round(Number(t.hours) * 100); });
      if (page.data.length < 1000) break;
    }
    setTimeTotalHours(hundredths / 100);
  };

  useEffect(() => {
    if (organization && isAdmin) fetchTimeEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, isAdmin, timeFilter, timeLimit]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newProject, setNewProject] = useState(emptyProject);
  const [projectError, setProjectError] = useState('');
  const [editingId, setEditingId] = useState(null); // null = adding a new project
  const [confirmDeleteId, setConfirmDeleteId] = useState(null); // project waiting for delete confirmation
  const [deleteError, setDeleteError] = useState('');
  const [chartCurrency, setChartCurrency] = useState(DEFAULT_CURRENCY);
  // Phone layout
  const isPhone = useIsPhone();
  const [phoneTab, setPhoneTab] = useState('projects');
  const [phoneProjectId, setPhoneProjectId] = useState(null); // project shown on the Tasks and Costs tabs
  const [phoneOpenId, setPhoneOpenId] = useState(null); // project card showing its actions
  const [projectSearch, setProjectSearch] = useState('');
  const [projectsView, setProjectsView] = useState('list'); // Projects tab: 'list' or 'overview'
  const [invoicesOpen, setInvoicesOpen] = useState(false);
  const [timeSheetOpen, setTimeSheetOpen] = useState(false);

  const calculateMetrics = () => {
    const total = projects.length;
    const completed = projects.filter(p => p.status === 'Completed').length;
    const inProgress = projects.filter(p => p.status === 'In Progress').length;
    const avgProgress = total === 0 ? 0 : projects.reduce((sum, p) => sum + progressFor(p), 0) / total;

    return { total, completed, inProgress, avgProgress };
  };

  const metrics = calculateMetrics();

  const closeProjectForm = () => {
    setShowAddForm(false);
    setEditingId(null);
    setNewProject(emptyProject);
    setProjectError('');
  };

  // A new project asks only for name, event date and client; everything else starts from these defaults
  // (shown in a summary line with "Change"). Agreed 29 Nov 2026.
  const usualCurrency = () => {
    const counts = {};
    projects.forEach(p => { counts[p.currency] = (counts[p.currency] || 0) + 1; });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || DEFAULT_CURRENCY;
  };
  const newProjectDefaults = () => ({
    ...emptyProject,
    startDate: todayStr(),
    owner: user?.fullName || user?.firstName || user?.primaryEmailAddress?.emailAddress || '',
    currency: usualCurrency(),
    hourlyRate: defaultHourlyRate ? String(defaultHourlyRate) : ''
  });

  const openNewProjectForm = () => {
    if (showAddForm && editingId === null) return closeProjectForm();
    setEditingId(null);
    setNewProject(newProjectDefaults());
    setProjectError('');
    setShowAddForm(true);
  };

  // Open the same form, filled in with an existing project's details.
  const startEditing = (project) => {
    setEditingId(project.id);
    setNewProject({
      name: project.name,
      status: project.status,
      startDate: project.startDate || '',
      endDate: project.endDate || '',
      owner: project.owner || '',
      budget: String(project.budget),
      spent: String(project.spent),
      hourlyRate: Number(project.hourly_rate) ? String(Number(project.hourly_rate)) : '',
      currency: project.currency,
      clientName: project.client_name || '',
      clientAddress: project.client_address || ''
    });
    setProjectError('');
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // A project's currency is fixed once it has cost categories, so their amounts keep their meaning.
  const currencyLocked = editingId !== null && categories.some(c => c.project_id === editingId);

  const saveProject = async () => {
    if (!newProject.name.trim() || !newProject.endDate) {
      setProjectError('Add a project name and the event date.');
      return;
    }
    // A new project's start date defaults to today; for an event already past, it starts on the event date.
    const startDate = !newProject.startDate || (editingId === null && newProject.endDate < newProject.startDate && newProject.startDate === todayStr())
      ? newProject.endDate : newProject.startDate;
    if (newProject.endDate < startDate) {
      setProjectError('The event date can’t be before the start date.');
      return;
    }
    // Budget and Amount Spent: 0 or more, up to 2 decimal places; blank counts as 0.
    const budget = parseMoney(newProject.budget);
    if (budget === null) {
      setProjectError('Budget must be 0 or more, with up to 2 decimal places.');
      return;
    }
    const spent = parseMoney(newProject.spent);
    if (spent === null) {
      setProjectError('Amount Spent must be 0 or more, with up to 2 decimal places.');
      return;
    }
    const hourlyRate = parseMoney(newProject.hourlyRate);
    if (hourlyRate === null) {
      setProjectError('Hourly Rate must be 0 or more, with up to 2 decimal places.');
      return;
    }
    const details = {
      name: newProject.name.trim(),
      status: newProject.status,
      start_date: startDate,
      end_date: newProject.endDate,
      owner: newProject.owner,
      budget,
      spent,
      hourly_rate: hourlyRate,
      currency: newProject.currency,
      client_name: newProject.clientName.trim(),
      client_address: newProject.clientAddress.trim()
    };
    const { error } = editingId === null
      ? await supabase.from('projects').insert({ org_id: organization.id, ...details })
      : await supabase.from('projects').update(details).eq('id', editingId);
    if (error) {
      setProjectError('Could not save the project. Please try again.');
      return;
    }
    closeProjectForm();
    fetchProjects();
  };

  // Changes one or two figures in place (e.g. the budget, tapped in the project list). Returns true when saved.
  const updateProject = async (id, changes) => {
    const { error } = await supabase.from('projects').update(changes).eq('id', id);
    if (error) return false;
    setProjects(ps => ps.map(p => p.id === id ? { ...p, ...changes } : p)); // no reload, so the list doesn't flash
    return true;
  };

  // Deleting a project also deletes its cost categories and items, so it's confirmed first.
  const deleteProject = async (id) => {
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) {
      setDeleteError('Could not delete the project. Please try again.');
      return;
    }
    setConfirmDeleteId(null);
    setDeleteError('');
    if (editingId === id) closeProjectForm();
    if (openCostsFor === id) setOpenCostsFor(null);
    fetchProjects();
    fetchCosts();
    fetchTasks();
    fetchInvoices();
    if (invoiceFor === id) setInvoiceFor(null);
    if (openTasksFor === id) setOpenTasksFor(null);
  };

  const addTimeEntry = async () => {
    const hours = parseHours(newEntry.hours);
    if (!newEntry.projectId || !newEntry.date || hours === null) {
      setTimeError('Choose a project, a date, and hours between 0 and 24 (up to 2 decimal places).');
      return;
    }
    const { error } = await supabase.from('time_entries').insert({
      org_id: organization.id,
      project_id: Number(newEntry.projectId),
      user_id: user.id,
      entry_date: newEntry.date,
      hours,
      note: newEntry.note
    });
    if (error) {
      setTimeError('Could not log time. Please try again.');
      return;
    }
    setTimeError('');
    setTimeSheetOpen(false);
    setNewEntry({ projectId: newEntry.projectId, date: todayStr(), hours: '', note: '' });
    fetchTimeEntries();
    fetchUnbilledTime();
  };

  const deleteTimeEntry = async (id) => {
    const { error } = await supabase.from('time_entries').delete().eq('id', id);
    if (!error) {
      if (editingEntry?.id === id) setEditingEntry(null);
      fetchTimeEntries();
      fetchUnbilledTime();
    }
  };

  // Editing logged time: only your own entries that haven't been billed yet.
  const [editingEntry, setEditingEntry] = useState(null); // { id, projectId, date, hours, note }
  const [entryError, setEntryError] = useState('');

  const startEditingEntry = (entry) => {
    setEntryError('');
    setEditingEntry({
      id: entry.id,
      projectId: String(entry.project_id),
      date: entry.entry_date,
      hours: String(Number(entry.hours)),
      note: entry.note || ''
    });
  };

  const saveTimeEntry = async () => {
    const hours = parseHours(editingEntry.hours);
    if (!editingEntry.projectId || !editingEntry.date || hours === null) {
      setEntryError('Choose a project, a date, and hours between 0 and 24 (up to 2 decimal places).');
      return;
    }
    const { error } = await supabase.from('time_entries').update({
      project_id: Number(editingEntry.projectId),
      entry_date: editingEntry.date,
      hours,
      note: editingEntry.note
    }).eq('id', editingEntry.id);
    if (error) {
      setEntryError('Could not save the changes. Please try again.');
      return;
    }
    setEditingEntry(null);
    setEntryError('');
    fetchTimeEntries();
    fetchUnbilledTime();
  };

  const projectName = (id) => projects.find(p => p.id === id)?.name || 'Unknown project';

  const getStatusColor = (status) => {
    switch(status) {
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'In Progress': return 'bg-blue-100 text-blue-800';
      case 'Planning': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getDaysRemaining = (endDate) => {
    const end = new Date(endDate);
    const today = new Date();
    const diff = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const getGanttPosition = (startDate, endDate) => {
    const projectStart = new Date(startDate);
    const projectEnd = new Date(endDate);

    const allDates = projects.flatMap(p => [new Date(p.startDate), new Date(p.endDate)]);
    const minDate = new Date(Math.min(...allDates));
    const maxDate = new Date(Math.max(...allDates));

    const totalDays = (maxDate - minDate) / (1000 * 60 * 60 * 24);
    const startOffset = ((projectStart - minDate) / (1000 * 60 * 60 * 24)) / totalDays * 100;
    const duration = ((projectEnd - projectStart) / (1000 * 60 * 60 * 24)) / totalDays * 100;

    return { left: `${startOffset}%`, width: `${duration}%` };
  };

  // A project's Amount Spent = what was entered on the project + its cost items marked Paid.
  const priceBook = useMemo(() => buildPriceBook(costItems, projects, priceRaises), [costItems, projects, priceRaises]);
  const itemsFor = (projectId) => costItems.filter(i => i.project_id === projectId);
  const spentFor = (project) => sumMoney([project.spent, itemTotals(itemsFor(project.id)).paid]);

  // The Budget Overview compares projects in one currency at a time, so amounts are never mixed.
  const budgetData = projects
    .filter(p => p.currency === chartCurrency)
    .map(p => ({ name: p.name, Budget: p.budget, Spent: spentFor(p) }));
  const projectCountFor = (code) => projects.filter(p => p.currency === code).length;
  const inputClass = "px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500";
  // Drag-down refresh on the phone: reload everything.
  const refreshAll = () => Promise.all([
    fetchProjects(), fetchCosts(), fetchTasks(), fetchInvoices(), ...(isAdmin ? [fetchTimeEntries()] : [])
  ]);
  return {
    user, organization, isAdmin, supabase, loading, isPhone, inputClass,
    // settings and dates
    dateFormat, setDateFormat, fd, defaultHourlyRate, setDefaultHourlyRate, priceRaises, priceBook, refreshOrgSettings: fetchDateFormat, shortDate, showSettings, setShowSettings,
    // projects
    projects, metrics, showAddForm, newProject, setNewProject, projectError, editingId, currencyLocked,
    openNewProjectForm, closeProjectForm, startEditing, saveProject, updateProject, deleteProject,
    confirmDeleteId, setConfirmDeleteId, deleteError, setDeleteError,
    projectName, getStatusColor, getDaysRemaining, getGanttPosition, progressFor,
    chartCurrency, setChartCurrency, budgetData, projectCountFor,
    // tasks
    tasksFor, refreshTasks, openTasksFor, setOpenTasksFor,
    // costs
    categories, itemsFor, spentFor, unbilledTime, billLoggedTime, refreshCostsAndTime, openCostsFor, setOpenCostsFor,
    // invoices
    invoices, invoiceItems, invoiceMoneyRows, invoicesFor, itemInvoice, uninvoicedItemsFor, unbilledTimeFor,
    newToInvoiceFor, invoiceFor, setInvoiceFor, moneyFor, setMoneyFor, moneyOf, invoiceProjectName,
    downloadInvoice, refreshAfterInvoice,
    // time tracking
    timeEntries, timeCount, timeTotalHours, timeFilter, setTimeFilter, timeFiltered, timeRangeBad, showMoreTime,
    newEntry, setNewEntry, timeError, setTimeError, addTimeEntry, deleteTimeEntry,
    editingEntry, setEditingEntry, entryError, setEntryError, startEditingEntry, saveTimeEntry,
    // phone layout
    phoneTab, setPhoneTab, phoneProjectId, setPhoneProjectId, phoneOpenId, setPhoneOpenId,
    projectSearch, setProjectSearch, projectsView, setProjectsView,
    invoicesOpen, setInvoicesOpen, timeSheetOpen, setTimeSheetOpen,
    refreshAll,
  };
}
