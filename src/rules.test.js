// Automated tests for the app's money, price and date rules (run with `npm test`).
import { describe, it, expect } from 'vitest';
import { parseMoney, parseHours, sumMoney, formatMoney, formatMoneyFixed, MONEY_TYPING, HOURS_TYPING } from './money.js';
import { buildPriceBook, raisedPrice, suggestPrices } from './prices.js';
import { formatDate, formatDatesIn } from './dates.jsx';
import { invoiceMoney } from './InvoiceMoney.jsx';

describe('money fields', () => {
  it('accepts 0 or more with up to 2 decimal places', () => {
    expect(parseMoney('')).toBe(0);
    expect(parseMoney('12')).toBe(12);
    expect(parseMoney('12.5')).toBe(12.5);
    expect(parseMoney('12.')).toBe(12);
    expect(parseMoney('12.345')).toBeNull();
    expect(parseMoney('-1')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
  });
  it('blocks a third decimal place while typing', () => {
    expect(MONEY_TYPING.test('3.4')).toBe(true);
    expect(MONEY_TYPING.test('3.')).toBe(true);
    expect(MONEY_TYPING.test('3.456')).toBe(false);
  });
  it('adds up in pence without drift', () => {
    expect(sumMoney([0.1, 0.2])).toBe(0.3);
    expect(sumMoney([1000.1, 2419.9])).toBe(3420);
    expect(sumMoney([10, -2.5, -7.5])).toBe(0);
  });
  it('invoices always show pence', () => {
    expect(formatMoneyFixed(3420)).toBe('£3,420.00');
    expect(formatMoneyFixed(3.5, 'EUR')).toBe('€3.50');
    expect(formatMoney(3420)).toBe('£3,420');
    expect(formatMoney(3.5, 'USD')).toBe('$3.50');
  });
});

describe('hours', () => {
  it('more than 0, up to 24, 2 decimal places', () => {
    expect(parseHours('1.5')).toBe(1.5);
    expect(parseHours('.25')).toBe(0.25);
    expect(parseHours('24')).toBe(24);
    expect(parseHours('24.01')).toBeNull();
    expect(parseHours('0')).toBeNull();
    expect(parseHours('')).toBeNull();
    expect(parseHours('1.555')).toBeNull();
    expect(HOURS_TYPING.test('123')).toBe(false);
  });
});

describe('price suggestions', () => {
  const projects = [{ id: 1, currency: 'GBP' }, { id: 2, currency: 'EUR' }];
  const items = [
    { id: 1, project_id: 1, description: 'Bouquet', supplier: 'Old', unit_cost: 50, created_at: '2026-10-01' },
    { id: 2, project_id: 1, description: ' bouquet ', supplier: 'New', unit_cost: 60, created_at: '2026-11-01' },
    { id: 3, project_id: 2, description: 'Bouquet', supplier: 'EU', unit_cost: 70, created_at: '2026-11-05' },
    { id: 4, project_id: 1, description: 'Table bouquet', supplier: 'X', unit_cost: 20, created_at: '2026-11-02' }
  ];
  it('keeps the latest price per name and currency', () => {
    const book = buildPriceBook(items, projects);
    const gbp = book.find(e => e.currency === 'GBP' && e.key === 'bouquet');
    expect(gbp.unitCost).toBe(60);
    expect(gbp.supplier).toBe('New');
    expect(book.filter(e => e.key === 'bouquet')).toHaveLength(2);
  });
  it('suggests only the same currency, names starting with the text first', () => {
    const book = buildPriceBook(items, projects);
    const s = suggestPrices(book, 'bou', 'GBP');
    expect(s.map(e => e.key)).toEqual(['bouquet', 'table bouquet']);
    expect(suggestPrices(book, 'b', 'GBP')).toEqual([]);
    expect(suggestPrices(book, 'bouquet', 'USD')).toEqual([]);
  });
  it('applies only raises made after the price was last used, compounding, to the penny', () => {
    const raises = [{ raised_at: '2026-10-15', percent: 10 }, { raised_at: '2026-11-10', percent: 10 }];
    expect(raisedPrice(50, '2026-10-01', raises)).toBe(60.5);
    expect(raisedPrice(50, '2026-11-01', raises)).toBe(55);
    expect(raisedPrice(50, '2026-12-01', raises)).toBe(50);
    expect(raisedPrice(9.99, '2026-01-01', [{ raised_at: '2026-02-01', percent: 3 }])).toBe(10.29);
  });
});

describe('dates', () => {
  it('UK by default, US as the option', () => {
    expect(formatDate('2026-11-28')).toBe('28 Nov 2026');
    expect(formatDate('2026-11-28', 'numeric')).toBe('28/11/2026');
    expect(formatDate('2026-11-28', 'weekday')).toBe('Sat 28 Nov 2026');
    expect(formatDate('2026-11-28', 'long')).toBe('28 November 2026');
    expect(formatDate('2026-11-28', 'medium', 'us')).toBe('Nov 28, 2026');
    expect(formatDate('2026-11-28', 'numeric', 'us')).toBe('11/28/2026');
  });
  it('leaves bad dates alone', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate('2026-02-31')).toBe('2026-02-31');
    expect(formatDate('soon')).toBe('soon');
  });
  it('rewrites dates inside text', () => {
    expect(formatDatesIn('Logged time: 3 h (2026-11-20)')).toBe('Logged time: 3 h (20/11/2026)');
  });
});

describe('invoice balance and status', () => {
  const inv = { id: 1, total: 600 };
  const m = (extra) => invoiceMoney(inv, extra);
  it('Unpaid, Part paid, Paid', () => {
    expect(m({}).status).toBe('Unpaid');
    expect(m({ payments: [{ invoice_id: 1, amount: 100 }] })).toMatchObject({ status: 'Part paid', balance: 500 });
    expect(m({ payments: [{ invoice_id: 1, amount: 600 }] })).toMatchObject({ status: 'Paid', balance: 0, refundable: 0 });
  });
  it('ignores other invoices', () => {
    expect(m({ payments: [{ invoice_id: 2, amount: 600 }] }).status).toBe('Unpaid');
  });
  it('a part credit lowers what is owed', () => {
    const r = m({ payments: [{ invoice_id: 1, amount: 300 }], creditNotes: [{ invoice_id: 1, total: 300 }] });
    expect(r).toMatchObject({ status: 'Paid', balance: 0, refundable: 0 });
  });
  it('full credit after payment: Credited with a refund due, cleared by the refund', () => {
    const base = { payments: [{ invoice_id: 1, amount: 330 }], creditNotes: [{ invoice_id: 1, total: 600 }] };
    expect(m(base)).toMatchObject({ status: 'Credited', refundable: 330 });
    expect(m({ ...base, refunds: [{ invoice_id: 1, amount: 330 }] })).toMatchObject({ refundable: 0, balance: 0 });
  });
  it('pennies add up', () => {
    const r = invoiceMoney({ id: 1, total: 100.01 }, { payments: [{ invoice_id: 1, amount: 33.34 }, { invoice_id: 1, amount: 33.33 }, { invoice_id: 1, amount: 33.34 }] });
    expect(r).toMatchObject({ balance: 0, status: 'Paid' });
  });
});
