import React, { useState } from 'react';

function BillingPanel({ bills, reservations, onMarkPaid, onPaymentFailed, onCreateInvoices, onAddServiceCharge }) {
  const [activeFilter, setActiveFilter] = useState('All invoices');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [completedPayment, setCompletedPayment] = useState(null);
  const pageSize = 5;
  const reservationById = new Map(reservations.map((reservation) => [reservation.id, reservation]));
  const invoices = bills.map((bill) => {
    const reservation = reservationById.get(bill.id);
    const dueDate = String(bill.dueDate || reservation?.departure || '').slice(0, 10);
    const isOverdue = bill.status !== 'Paid' && Number(bill.amount) > 0 && dueDate && dueDate < getTodayDate();
    return { ...bill, dueDate, invoiceStatus: bill.status === 'Paid' ? 'Paid' : bill.status === 'Partial' ? 'Partial' : isOverdue ? 'Overdue' : 'Pending' };
  });
  const outstanding = invoices.filter((invoice) => invoice.invoiceStatus !== 'Paid')
    .reduce((total, invoice) => total + invoice.amount, 0);
  const paidInvoices = invoices.filter((invoice) => invoice.invoiceStatus === 'Paid');
  const today = getTodayDate();
  const paymentsToday = invoices.reduce((total, invoice) => total + getInvoicePaymentTotalForDate(invoice, today), 0);
  const paymentCountToday = invoices.reduce((count, invoice) => count + (getInvoicePaymentTotalForDate(invoice, today) > 0 ? 1 : 0), 0);
  const pendingCount = invoices.filter((invoice) => invoice.invoiceStatus === 'Pending').length;
  const overdueInvoices = invoices.filter((invoice) => invoice.invoiceStatus === 'Overdue');
  const overdueTotal = overdueInvoices.reduce((total, invoice) => total + invoice.amount, 0);
  const unbilledReservationCount = reservations.filter((reservation) => (
    reservation.status === 'Checked-Out' && !bills.some((bill) => bill.id === reservation.id)
  )).length;
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const revenueDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    const dateKey = getDateKey(date);
    const amount = invoices.reduce((total, invoice) => total + getInvoicePaymentTotalForDate(invoice, dateKey), 0);
    return { date, amount };
  });
  const weeklyRevenue = revenueDays.reduce((total, day) => total + day.amount, 0);
  const maxRevenue = Math.max(...revenueDays.map((day) => day.amount), 1);
  const revenuePoints = revenueDays.map((day, index) => `${24 + index * 52},${124 - (day.amount / maxRevenue) * 94}`).join(' ');
  const filteredInvoices = invoices.filter((invoice) => {
    const matchesStatus = activeFilter === 'All invoices' || invoice.invoiceStatus === activeFilter;
    const matchesDates = (!startDate || (invoice.dueDate && invoice.dueDate >= startDate))
      && (!endDate || (invoice.dueDate && invoice.dueDate <= endDate));
    return matchesStatus && matchesDates;
  });
  const pageCount = Math.max(1, Math.ceil(filteredInvoices.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * pageSize;
  const visibleInvoices = filteredInvoices.slice(firstIndex, firstIndex + pageSize);
  const paymentInvoice = invoices.find((invoice) => invoice.id === paymentInvoiceId);

  function startPayment(invoice) {
    setSelectedInvoice(null);
    setCompletedPayment(null);
    setPaymentMethod(invoice.paymentMethod || 'Cash');
    setPaymentAmount(Number(invoice.amount) || 0);
    setPaymentInvoiceId(invoice.id);
  }

  async function processPayment() {
    if (!paymentInvoice) return;
    const paidAt = new Date().toISOString();
    const amount = Math.min(Math.max(0, Number(paymentAmount) || 0), Number(paymentInvoice.amount) || 0);
    if (!amount) return;
    await onMarkPaid(paymentInvoice.id, paymentMethod, amount);
    setCompletedPayment({ ...paymentInvoice, amount, paymentMethod, paidAt, paymentAttemptStatus: 'Succeeded', paymentError: '' });
    setPaymentInvoiceId(null);
  }

  function simulatePaymentFailure() {
    if (!paymentInvoice) return;
    onPaymentFailed(paymentInvoice.id, paymentMethod);
  }

  if (completedPayment) {
    return (
      <PaymentSuccess
        invoice={completedPayment}
        onBack={() => setCompletedPayment(null)}
      />
    );
  }

  if (paymentInvoice) {
    return (
      <PaymentCheckout
        invoice={paymentInvoice}
        reservation={reservationById.get(paymentInvoice.id)}
        paymentMethod={paymentMethod}
        paymentAmount={paymentAmount}
        onPaymentAmountChange={setPaymentAmount}
        onPaymentMethodChange={setPaymentMethod}
        onBack={() => setPaymentInvoiceId(null)}
        onProcess={processPayment}
        onSimulateFailure={simulatePaymentFailure}
        onAddServiceCharge={(charge) => onAddServiceCharge(paymentInvoice.id, charge)}
        recentPayments={paidInvoices.slice(0, 4)}
      />
    );
  }

  function changeFilter(filter) {
    setActiveFilter(filter);
    setPage(1);
  }

  function exportCsv() {
    const rows = [
      ['Invoice ID', 'Guest Name', 'Room', 'Total Amount (PHP)', 'Status', 'Due Date'],
      ...filteredInvoices.map((invoice) => [
        `INV-${invoice.id}`,
        invoice.guest,
        invoice.room,
        invoice.amount,
        invoice.invoiceStatus,
        invoice.dueDate,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'frontdesk-invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="frontdesk-billing-page" aria-label="Bills and payments">
      <div className="frontdesk-billing-intro">
        <p>Manage all guest billing activities and invoice tracking.</p>
        <button type="button" onClick={onCreateInvoices} disabled={!unbilledReservationCount}>＋ Create Invoice</button>
      </div>

      <div className="frontdesk-billing-metrics" aria-label="Billing summary">
        <article><span>Total outstanding</span><strong>{formatCurrency(outstanding)}</strong><small>{invoices.length} invoices</small></article>
        <article><span>Collected today</span><strong>{formatCurrency(paymentsToday)}</strong><small>{paymentCountToday} payments recorded</small></article>
        <article><span>Pending invoices</span><strong>{String(pendingCount).padStart(2, '0')}</strong><small>Awaiting payment</small></article>
        <article><span>Overdue invoices</span><strong>{String(overdueInvoices.length).padStart(2, '0')}</strong><small>{formatCurrency(overdueTotal)} overdue</small></article>
      </div>

      <section className="frontdesk-invoice-panel" aria-label="Invoice list">
        <div className="frontdesk-invoice-toolbar">
          <div className="frontdesk-invoice-tabs" role="tablist" aria-label="Filter invoices">
            {['All invoices', 'Pending', 'Partial', 'Paid', 'Overdue'].map((filter) => (
              <button type="button" role="tab" aria-selected={activeFilter === filter} className={activeFilter === filter ? 'active' : ''} key={filter} onClick={() => changeFilter(filter)}>
                {filter}
              </button>
            ))}
          </div>
          <div className="frontdesk-invoice-tools">
            <label><span>From</span><input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} aria-label="Invoice due date from" /></label>
            <label><span>To</span><input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} aria-label="Invoice due date to" /></label>
            <button type="button" className="frontdesk-export-button" onClick={exportCsv}>Export CSV</button>
          </div>
        </div>

        <div className="frontdesk-invoice-table-wrap">
          <table className="frontdesk-invoice-table">
            <thead><tr><th>Invoice ID</th><th>Guest name</th><th>Room</th><th>Total amount</th><th>Status</th><th>Due date</th><th>Actions</th></tr></thead>
            <tbody>
              {visibleInvoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>INV-{invoice.id}</td>
                  <td><strong>{invoice.guest}</strong><small>{reservationById.get(invoice.id)?.email || 'Guest invoice'}</small></td>
                  <td>{invoice.room === 'TBD' ? 'Unassigned' : `Room ${invoice.room}`}</td>
                  <td><strong>{formatCurrency(invoice.totalAmount ?? invoice.amount)}</strong></td>
                  <td><span className={`frontdesk-invoice-status ${invoice.invoiceStatus.toLowerCase()}`}>{invoice.invoiceStatus}</span></td>
                  <td>{formatGuestDate(invoice.dueDate)}</td>
                  <td className="frontdesk-invoice-actions">
                    {invoice.invoiceStatus !== 'Paid' && <button type="button" className="frontdesk-invoice-settle" onClick={() => startPayment(invoice)}>Settle</button>}
                    <button type="button" className="frontdesk-invoice-view" onClick={() => setSelectedInvoice(invoice)}>View</button>
                  </td>
                </tr>
              ))}
              {!visibleInvoices.length && <tr><td className="frontdesk-invoice-empty" colSpan="7">No invoices match the selected filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="frontdesk-invoice-pagination">
          <span>Showing {filteredInvoices.length ? firstIndex + 1 : 0}–{Math.min(firstIndex + pageSize, filteredInvoices.length)} of {filteredInvoices.length} invoices</span>
          <div>
            <button type="button" aria-label="Previous invoice page" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹</button>
            {Array.from({ length: pageCount }, (_, index) => <button type="button" key={index + 1} className={currentPage === index + 1 ? 'active' : ''} onClick={() => setPage(index + 1)} aria-label={`Page ${index + 1}`}>{index + 1}</button>)}
            <button type="button" aria-label="Next invoice page" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>›</button>
          </div>
        </div>
      </section>

      <div className="frontdesk-billing-insights">
        <section className="frontdesk-revenue-panel">
          <div><h2>Weekly Revenue Collection</h2><strong>{formatCurrency(weeklyRevenue)}</strong></div>
          {weeklyRevenue > 0 ? (
            <div className="frontdesk-revenue-chart">
              <div className="frontdesk-revenue-y-axis"><span>{formatCurrency(maxRevenue)}</span><span>{formatCurrency(maxRevenue / 2)}</span><span>₱0</span></div>
              <svg viewBox="0 0 360 145" role="img" aria-label={`Revenue collected this week: ${formatCurrency(weeklyRevenue)}`}>
                <line x1="20" y1="30" x2="350" y2="30" />
                <line x1="20" y1="75" x2="350" y2="75" />
                <line x1="20" y1="120" x2="350" y2="120" />
                <polygon points={`20,120 ${revenuePoints} 336,120`} />
                <polyline points={revenuePoints} />
                {revenueDays.map((day, index) => <circle key={getDateKey(day.date)} cx={24 + index * 52} cy={124 - (day.amount / maxRevenue) * 94} r="3" />)}
              </svg>
              <div className="frontdesk-revenue-x-axis">{revenueDays.map((day) => <span key={getDateKey(day.date)}>{day.date.toLocaleDateString(undefined, { weekday: 'short' })}</span>)}</div>
            </div>
          ) : <p className="frontdesk-revenue-empty">No payments have been recorded in the last 7 days.</p>}
        </section>
        <aside className="frontdesk-billing-insight">
          <h2>Quick Insights</h2>
          <p>{paidInvoices.length} of {invoices.length} invoices have been paid. There {outstanding === 1 ? 'is' : 'are'} {formatCurrency(outstanding)} in outstanding balances.</p>
          <div><span>Invoices paid</span><strong>{invoices.length ? Math.round((paidInvoices.length / invoices.length) * 100) : 0}%</strong></div>
          <div className="frontdesk-billing-progress"><span style={{ width: `${invoices.length ? Math.round((paidInvoices.length / invoices.length) * 100) : 0}%` }} /></div>
        </aside>
      </div>

      {selectedInvoice && (
        <div className="frontdesk-invoice-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedInvoice(null);
        }}>
          <section className="frontdesk-invoice-dialog" role="dialog" aria-modal="true" aria-labelledby="frontdesk-invoice-dialog-title">
            <header><h2 id="frontdesk-invoice-dialog-title">Invoice Details</h2><button type="button" aria-label="Close invoice details" onClick={() => setSelectedInvoice(null)}>×</button></header>
            <dl>
              <div><dt>Invoice ID</dt><dd>INV-{selectedInvoice.id}</dd></div>
              <div><dt>Guest</dt><dd>{selectedInvoice.guest}</dd></div>
              <div><dt>Room</dt><dd>{selectedInvoice.room === 'TBD' ? 'Unassigned' : `Room ${selectedInvoice.room}`}</dd></div>
              <div><dt>Amount</dt><dd>{formatCurrency(selectedInvoice.amount)}</dd></div>
              <div><dt>Status</dt><dd>{selectedInvoice.invoiceStatus}</dd></div>
              <div><dt>Due date</dt><dd>{formatGuestDate(selectedInvoice.dueDate)}</dd></div>
              {selectedInvoice.paidAt && <div><dt>Paid on</dt><dd>{formatGuestDate(selectedInvoice.paidAt.slice(0, 10))}</dd></div>}
            </dl>
            <footer>
              {selectedInvoice.invoiceStatus !== 'Paid' && <button type="button" className="frontdesk-invoice-settle" onClick={() => startPayment(selectedInvoice)}>Continue to payment</button>}
              <button type="button" className="frontdesk-invoice-view" onClick={() => setSelectedInvoice(null)}>Close</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

function PaymentCheckout({ invoice, reservation, paymentMethod, paymentAmount, onPaymentAmountChange, onPaymentMethodChange, onBack, onProcess, onSimulateFailure, onAddServiceCharge, recentPayments }) {
  const [serviceName, setServiceName] = useState('Laundry');
  const [serviceQuantity, setServiceQuantity] = useState(1);
  const servicePrices = { Laundry: 250, 'Extra Bed': 800 };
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
            <div className="frontdesk-service-charge-box">
              <div className="frontdesk-checkout-section-heading"><div><h3>Additional Services</h3><p>Laundry and extra bed charges</p></div></div>
              <div className="frontdesk-service-charge-controls">
                <label><span>Service</span><select value={serviceName} onChange={(event) => setServiceName(event.target.value)}><option value="Laundry">Laundry · ₱250</option><option value="Extra Bed">Extra Bed · ₱800</option></select></label>
                <label><span>Qty</span><input type="number" min="1" max="10" value={serviceQuantity} onChange={(event) => setServiceQuantity(event.target.value)} /></label>
                <button type="button" onClick={() => { const quantity = Math.max(1, Number(serviceQuantity) || 1); onAddServiceCharge({ id: `SC-${Date.now()}`, name: serviceName, unitPrice: servicePrices[serviceName], quantity, amount: servicePrices[serviceName] * quantity }); setServiceQuantity(1); }}>Add</button>
              </div>
              {invoice.serviceCharges?.length > 0 && <ul className="frontdesk-service-charge-list">{invoice.serviceCharges.map((charge) => <li key={charge.id}><span>{charge.name} × {charge.quantity}</span><strong>{formatCurrency(charge.amount)}</strong></li>)}</ul>}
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
            <label className="frontdesk-payment-amount"><span>Payment amount</span><input type="number" min="0.01" max={invoice.amount} step="0.01" value={paymentAmount} onChange={(event) => onPaymentAmountChange(event.target.value)} /><small>Remaining balance: {formatCurrency(invoice.amount)}</small></label>
            <button type="button" className="frontdesk-process-payment" onClick={onProcess}>Process Payment · {formatCurrency(paymentAmount)}</button>
            <button type="button" className="frontdesk-simulate-payment-failure" onClick={onSimulateFailure}>Simulate Payment Failure</button>
            <p className="frontdesk-payment-note">This records the selected method for this invoice. No external payment is charged.</p>
          </section>

          <section className="frontdesk-checkout-card frontdesk-checkout-payment-summary">
            <span>AMOUNT TO COLLECT</span>
            <strong>{formatCurrency(paymentAmount)}</strong>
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

function PaymentSuccess({ invoice, onBack }) {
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

function formatGuestDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(value);
}

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTodayDate() {
  return getDateKey(new Date());
}

function getInvoicePaymentTotalForDate(invoice, dateKey) {
  const history = Array.isArray(invoice.paymentHistory) ? invoice.paymentHistory : [];
  if (history.length) {
    return history
      .filter((payment) => payment.status === 'Succeeded' && getDateKey(new Date(payment.paidAt)) === dateKey)
      .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
  }
  return invoice.paidAt?.slice(0, 10) === dateKey ? Number(invoice.lastPaymentAmount) || Number(invoice.paidAmount) || 0 : 0;
}

export default BillingPanel;
