import { connection } from 'next/server';
import { sql } from '@/lib/db';
import PrintButton from './PrintButton';

export default async function PrintableDocumentPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  await connection();
  const { ref } = await params;
  const cleanRef = decodeURIComponent(ref || '').trim();

  const rows = await sql`
    SELECT * FROM orders
    WHERE UPPER(invoice_no) = UPPER(${cleanRef})
       OR UPPER(receipt_no) = UPPER(${cleanRef})
       OR UPPER(order_ref) = UPPER(${cleanRef})
    LIMIT 1
  `;

  const order = rows[0];

  if (!order) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="bg-white p-8 rounded-2xl shadow max-w-md text-center space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Document Not Found</h1>
          <p className="text-sm text-slate-600">No invoice or receipt matched reference <strong>{cleanRef}</strong>.</p>
          <a href="/" className="inline-block text-sm font-bold text-amber-700 underline">Return to Food Hub</a>
        </div>
      </main>
    );
  }

  const isPaid = ['paid', 'preparing', 'delivered'].includes(String(order.status));
  const docTitle = isPaid ? 'OFFICIAL PAYMENT RECEIPT' : 'QUOTATION / TAX INVOICE';
  const docNumber = isPaid ? (order.receipt_no || order.invoice_no || order.order_ref) : (order.invoice_no || order.order_ref);
  const dateFormatted = new Date(order.created_at).toLocaleDateString('en-UG', { dateStyle: 'long' });

  return (
    <main className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:py-0">
      <div className="max-w-2xl mx-auto mb-4 flex items-center justify-between print:hidden">
        <a href="/admin" className="text-xs font-bold text-slate-700 hover:underline">&larr; Back to Kitchen Dashboard</a>
        <PrintButton />
      </div>

      <article className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 shadow-sm print:shadow-none print:border-none space-y-8">
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-6">
          <div className="flex items-center gap-3.5">
            <img src="/chef-logo-192.png" alt="Chef Logo" className="w-14 h-14 rounded-full border border-amber-500 p-1" />
            <div>
              <h1 className="text-xl font-serif font-extrabold text-slate-900">Chef&apos;s Table &amp; Food Hub</h1>
              <p className="text-xs text-slate-500">Private Chef &bull; Fresh Meals &bull; Event Catering &bull; Kampala, Uganda</p>
            </div>
          </div>
          <div className="text-right">
            <span className={`inline-block text-xs font-extrabold px-3 py-1 rounded-full ${isPaid ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
              {docTitle}
            </span>
            <p className="text-sm font-extrabold text-slate-900 mt-2">{docNumber}</p>
            {isPaid && order.invoice_no && (
              <p className="text-[11px] text-slate-500">Invoice Ref: {order.invoice_no}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1">
            <p className="font-extrabold uppercase tracking-wider text-slate-400">Billed To</p>
            <p className="text-sm font-bold text-slate-900">{order.customer_name}</p>
            <p className="text-slate-600">Phone: {order.customer_phone}</p>
            {order.customer_email && <p className="text-slate-600">Email: {order.customer_email}</p>}
            <p className="text-slate-600">Delivery / Venue: {order.delivery_location}</p>
          </div>
          <div className="sm:text-right space-y-1">
            <p className="font-extrabold uppercase tracking-wider text-slate-400">Document Details</p>
            <p className="text-slate-700"><strong>Date Issued:</strong> {dateFormatted}</p>
            <p className="text-slate-700"><strong>Payment Method:</strong> {order.payment_method}</p>
            <p className="text-slate-700"><strong>Status:</strong> {String(order.status).replace(/_/g, ' ').toUpperCase()}</p>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-50 text-xs uppercase text-slate-600">
              <th className="py-3 px-4">Order / Event Description</th>
              <th className="py-3 px-4 text-right">Amount (UGX)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-200">
              <td className="py-4 px-4 text-slate-800">{order.items_summary}</td>
              <td className="py-4 px-4 text-right font-bold text-slate-900">
                {Number(order.total_ugx) > 0 ? `${Number(order.total_ugx).toLocaleString()} UGX` : 'Pending Quote'}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-full sm:w-64 bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              {isPaid ? 'Total Paid' : 'Total Due'}
            </span>
            <span className="text-lg font-extrabold">
              {Number(order.total_ugx) > 0 ? `${Number(order.total_ugx).toLocaleString()} UGX` : 'TBD'}
            </span>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Thank you for choosing Chef&apos;s Table &amp; Food Hub.</span>
          <span>Generated electronically &bull; Valid without signature</span>
        </div>
      </article>
    </main>
  );
}
