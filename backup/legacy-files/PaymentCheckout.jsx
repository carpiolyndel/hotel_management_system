import React from 'react';
import './PaymentCheckout.css';
import { formatCurrency, formatGuestDate } from './billingUtils';

function PaymentCheckout({
  invoice,
  reservation,
  paymentMethod,
  onPaymentMethodChange,
  onBack,
  onProcess,
  onSimulateFailure,
  recentPayments,
}) {
  const methods = [
    { name: 'Cash', detail: 'Payment at front desk', icon: '₱' },
    { name: 'Credit / Debit Card', detail: 'Visa or Mastercard', icon: '▣' },
    { name: 'GCash', detail: 'Mobile wallet', icon: 'G' },
    { name: 'Maya', detail: 'Digital wallet', icon: 'M' },
    { name: 'Bank Transfer', detail: 'Online or over-the-counter', icon: '▤' },
  ];

  return (
    <section className="frontdesk-checkout-page" aria-label="Checkout and payment">
      <header className="frontdesk-checkout-heading">
        <div>
          <p className="frontdesk-checkout-kicker">BILLS &amp; PAYMENTS</p>
          <h2>Checkout and Payment</h2>
          <p>Review the guest balance and record the payment method.</p>
        </div>
        <button type="button" className="frontdesk-checkout-back" onClick={onBack}>← Back to invoices</button>
      </header>

      <div className="frontdesk-checkout-grid">
        <div className="frontdesk-checkout-main">
          <section className="frontdesk-checkout-card frontdesk-checkout-guest">
            <div className="frontdesk-checkout-avatar" aria-hidden="true">{invoice.guest.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div>
            <div>
              <span>GUEST</span>
              <strong>{invoice.guest}</strong>
              <small>Invoice INV-{invoice.id}{reservation?.email ? ` · ${reservation.email}` : ''}</small>
            </div>
            <div className="frontdesk-checkout-room">
              <span>ROOM</span>
              <strong>{invoice.room === 'TBD' ? 'Unassigned' : invoice.room}</strong>
              {reservation?.arrival && reservation?.departure && (
                <small>{formatGuestDate(reservation.arrival)} – {formatGuestDate(reservation.departure)}</small>
              )}
            </div>
          </section>

          <section className="frontdesk-checkout-card frontdesk-checkout-balance">
            <div className="frontdesk-checkout-section-heading">
              <div><h3>Billing Details</h3><p>Invoice balance due</p></div>
              <span>INV-{invoice.id}</span>
            </div>
            <div className="frontdesk-checkout-charge">
              <div><strong>Reservation balance</strong><small>{invoice.room === 'TBD' ? 'Room not assigned' : `Room ${invoice.room}`}</small></div>
              <strong>{formatCurrency(invoice.amount)}</strong>
            </div>
            <div className="frontdesk-checkout-total"><span>Total amount due</span><strong>{formatCurrency(invoice.amount)}</strong></div>
          </section>
        </div>

        <aside className="frontdesk-checkout-side">
          <section className="frontdesk-checkout-card frontdesk-checkout-methods">
            <h3>Payment Method</h3>
            <div role="radiogroup" aria-label="Payment method">
              {methods.map((method) => (
                <label className={`frontdesk-payment-method${paymentMethod === method.name ? ' selected' : ''}`} key={method.name}>
                  <input
                    type="radio"
                    name="frontdesk-payment-method"
                    value={method.name}
                    checked={paymentMethod === method.name}
                    onChange={() => onPaymentMethodChange(method.name)}
                  />
                  <span className="frontdesk-payment-method-icon" aria-hidden="true">{method.icon}</span>
                  <span><strong>{method.name}</strong><small>{method.detail}</small></span>
                  <span className="frontdesk-payment-radio" aria-hidden="true" />
                </label>
              ))}
            </div>
            {invoice.paymentAttemptStatus === 'Failed' && <p className="frontdesk-payment-error" role="alert">{invoice.paymentError || 'Payment was not completed. This invoice is still unpaid. Retry the payment or choose another method.'}</p>}
            <button type="button" className="frontdesk-process-payment" onClick={onProcess}>Process Payment · {formatCurrency(invoice.amount)}</button>
            <button type="button" className="frontdesk-simulate-payment-failure" onClick={onSimulateFailure}>Simulate Payment Failure</button>
            <p className="frontdesk-payment-note">This records the selected method for this invoice. No external payment is charged.</p>
          </section>

          <section className="frontdesk-checkout-card frontdesk-checkout-payment-summary">
            <span>AMOUNT TO COLLECT</span>
            <strong>{formatCurrency(invoice.amount)}</strong>
            <small>Invoice INV-{invoice.id}</small>
          </section>
        </aside>
      </div>

      <section className="frontdesk-checkout-card frontdesk-recent-payments">
        <div className="frontdesk-checkout-section-heading">
          <h3>Recent Paid Invoices</h3>
          <span>Latest recorded payments</span>
        </div>
        <div className="frontdesk-recent-payments-table-wrap">
          <table>
            <thead><tr><th>Invoice ID</th><th>Guest name</th><th>Payment date</th><th>Amount</th><th>Method</th><th>Status</th></tr></thead>
            <tbody>
              {recentPayments.map((paidInvoice) => (
                <tr key={paidInvoice.id}>
                  <td>INV-{paidInvoice.id}</td>
                  <td>{paidInvoice.guest}</td>
                  <td>{formatGuestDate(paidInvoice.paidAt?.slice(0, 10))}</td>
                  <td>{formatCurrency(paidInvoice.amount)}</td>
                  <td>{paidInvoice.paymentMethod || 'Not specified'}</td>
                  <td><span className="frontdesk-invoice-status paid">Paid</span></td>
                </tr>
              ))}
              {!recentPayments.length && <tr><td colSpan="6" className="frontdesk-invoice-empty">No payments have been recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

export function PaymentSuccess({ invoice, onBack }) {
  const paidAt = new Date(invoice.paidAt);
  const receiptNumber = `PAY-${invoice.id}-${paidAt.toISOString().replace(/\D/g, '').slice(0, 12)}`;
  const receiptDate = paidAt.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
  const receiptTime = paidAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const amountPaid = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(invoice.amount);

  function downloadReceipt() {
    const receipt = [
      'HOTEL MANAGEMENT SYSTEM',
      'PAYMENT RECEIPT',
      '',
      `Payment ID: ${receiptNumber}`,
      `Invoice number: INV-${invoice.id}`,
      `Guest: ${invoice.guest}`,
      `Room: ${invoice.room === 'TBD' ? 'Unassigned' : invoice.room}`,
      `Payment method: ${invoice.paymentMethod}`,
      `Date and time: ${paidAt.toLocaleString()}`,
      `Amount paid: ${amountPaid}`,
      'Status: Paid',
      '',
      'Payment recorded in the hotel management system. No external payment gateway was charged.',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([receipt], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receiptNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="frontdesk-payment-success" aria-labelledby="frontdesk-payment-success-title">
      <div className="frontdesk-payment-success-content">
        <div className="frontdesk-payment-success-check" aria-hidden="true">✓</div>
        <h2 id="frontdesk-payment-success-title">Thank you! Payment successful.</h2>
        <p className="frontdesk-payment-success-message">The payment has been recorded. Keep a copy of this receipt for your records.</p>

        <div className="frontdesk-payment-success-card">
          <dl className="frontdesk-payment-receipt">
            <div><dt>Payment ID</dt><dd>{receiptNumber}</dd></div>
            <div><dt>Invoice</dt><dd>INV-{invoice.id}</dd></div>
            <div><dt>Guest</dt><dd>{invoice.guest}</dd></div>
            <div><dt>Payment method</dt><dd>{invoice.paymentMethod}</dd></div>
            <div><dt>Date and time</dt><dd>{receiptDate} | {receiptTime}</dd></div>
          </dl>
          <div className="frontdesk-payment-receipt-total"><span>Total amount paid</span><strong>{amountPaid}</strong></div>
        </div>

        <button type="button" className="frontdesk-download-receipt" onClick={downloadReceipt}>▣&nbsp; Download Receipt</button>
        <button type="button" className="frontdesk-payment-return" onClick={onBack}>←&nbsp; Back to Bills &amp; Payments</button>
        <p className="frontdesk-payment-demo-note">Payment recorded in the hotel system. No external payment gateway was charged.</p>
      </div>
    </section>
  );
}

export default PaymentCheckout;
