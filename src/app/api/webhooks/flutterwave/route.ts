import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

async function generateNextReceiptNo(): Promise<string> {
  const rows = await sql`
    SELECT receipt_no FROM orders
    WHERE receipt_no LIKE 'CHF-RCPT-2027-%'
    ORDER BY id DESC
  `;
  let maxSeq = 0;
  for (const r of rows) {
    const num = parseInt(String(r.receipt_no).replace('CHF-RCPT-2027-', ''), 10);
    if (!isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `CHF-RCPT-2027-${String(maxSeq + 1).padStart(3, '0')}`;
}

export async function POST(req: Request) {
  const secretHash = process.env.FLW_WEBHOOK_HASH || '';
  const signature = req.headers.get('verif-hash') || '';

  if (secretHash && signature !== secretHash) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  try {
    const payload = await req.json();
    const txData = payload?.data || payload;
    const status = String(txData?.status || '').toLowerCase();
    const txRef = String(txData?.tx_ref || '');

    if (status === 'successful' && txRef) {
      const baseRef = txRef.replace(/-\d{4}$/, '');
      const existing = await sql`
        SELECT id, receipt_no FROM orders
        WHERE UPPER(invoice_no) = UPPER(${baseRef})
           OR UPPER(order_ref) = UPPER(${baseRef})
        LIMIT 1
      `;

      if (existing.length > 0) {
        const receiptNo = existing[0].receipt_no || (await generateNextReceiptNo());
        await sql`
          UPDATE orders
          SET status = 'paid', receipt_no = ${receiptNo}
          WHERE id = ${existing[0].id}
        `;
      }
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
