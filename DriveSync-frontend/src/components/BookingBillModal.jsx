import { useEffect, useState } from 'react';
import { Car, CheckCircle2, Gauge, Printer, ReceiptText, User, X } from 'lucide-react';
import Button from './ui/Button';
import StatusBadge from './ui/StatusBadge';
import apiClient from '../api/apiClient';
import { formatDate, formatMoney, shortId } from '../utils/format';

export default function BookingBillModal({ booking, vehicle, customer, mode = 'return', onClose }) {
  const [summary, setSummary] = useState(null);
  const [loadingPayments, setLoadingPayments] = useState(true);

  useEffect(() => {
    if (!booking?._id) return;
    let cancelled = false;
    setLoadingPayments(true);
    apiClient
      .get(`/payments/booking/${booking._id}/summary`)
      .then((res) => {
        if (!cancelled) setSummary(res.data?.data || null);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPayments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [booking?._id]);

  if (!booking) return null;

  const isReturnBill = mode === 'return' || booking.status === 'Completed';
  const billNo = isReturnBill
    ? booking.finalBillNumber || `INV-${shortId(booking._id)}`
    : booking.pickupBillNumber || `PKP-${shortId(booking._id)}`;
  const issuedDate = isReturnBill
    ? booking.returnedAt || booking.updatedAt
    : booking.handoverAt || booking.updatedAt;

  const customerName = booking.handoverDetails?.customerName || customer?.name || 'Customer';
  const customerPhone = booking.handoverDetails?.customerPhone || customer?.phone || 'N/A';
  const customerEmail = booking.handoverDetails?.customerEmail || customer?.email || 'N/A';
  const licenseNumber = booking.handoverDetails?.licenseNumber || customer?.licenseNumber || 'N/A';
  const pickupLocation = booking.handoverDetails?.pickupLocation || booking.pickupLocation || vehicle?.location || 'Main Branch';

  const baseRental = Number(booking.totalPrice || 0);
  const additionalCharges = Array.isArray(booking.additionalCharges) ? booking.additionalCharges : [];
  const additionalTotal = Number(
    booking.additionalChargesTotal ?? additionalCharges.reduce((sum, c) => sum + Number(c.amount || 0), 0)
  );
  const grandTotal = isReturnBill
    ? Number(booking.finalTotalPrice ?? baseRental + additionalTotal)
    : baseRental;

  const payments = Array.isArray(summary?.payments) ? summary.payments : [];
  const rentalAndExtraPaid = payments
    .filter((p) => p.paymentStatus === 'Successful' && p.paymentType !== 'Security Deposit')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pendingAmount = payments
    .filter((p) => p.paymentStatus === 'Pending' && p.paymentType !== 'Security Deposit')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const depositHeld = Number(summary?.depositHeld || 0);
  const balanceDue = Math.max(0, grandTotal - rentalAndExtraPaid);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ds-navy/60 p-4 backdrop-blur-xs overflow-y-auto print:bg-white print:p-0">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden my-auto print:shadow-none print:max-w-full">
        {/* Header */}
        <div className="bg-gradient-to-r from-ds-navy to-ds-royal px-6 py-4 text-white flex items-center justify-between print:bg-ds-navy">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold">
                {isReturnBill ? 'Final Vehicle Return Invoice' : 'Vehicle Pickup Handover Bill'}
              </h3>
              <p className="text-xs text-blue-100">
                Bill No: <strong className="text-white">{billNo}</strong> &bull; Booking #{shortId(booking._id)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition cursor-pointer"
            >
              <Printer className="h-4 w-4" /> Print Bill
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bill"
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-sm max-h-[82vh] overflow-y-auto print:max-h-none">
          {/* Top Status & Dates */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs text-ds-muted">Issued On</p>
              <p className="font-bold text-ds-ink">{issuedDate ? formatDate(issuedDate) : formatDate(new Date())}</p>
            </div>
            <div>
              <p className="text-xs text-ds-muted">Rental Schedule</p>
              <p className="font-semibold text-ds-ink">
                {formatDate(booking.startDate)} ({booking.pickupTime || '09:00'}) &rarr;{' '}
                {formatDate(booking.endDate)} ({booking.returnTime || '18:00'})
              </p>
            </div>
            <StatusBadge status={booking.status} />
          </div>

          {/* Customer & Vehicle Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-ds-surface p-4 space-y-1.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-ds-royal flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" /> Customer Details
              </p>
              <p className="font-bold text-ds-ink text-sm">{customerName}</p>
              <p className="text-ds-muted">Phone: {customerPhone}</p>
              <p className="text-ds-muted">Email: {customerEmail}</p>
              <p className="text-ds-muted">License No: {licenseNumber}</p>
              <p className="text-ds-muted">Pickup Location: {pickupLocation}</p>
            </div>

            <div className="rounded-xl bg-ds-surface p-4 space-y-1.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-ds-royal flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5" /> Vehicle & Odometer
              </p>
              <p className="font-bold text-ds-ink text-sm">
                {vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.year})` : `Vehicle #${shortId(booking.vehicleId)}`}
              </p>
              {booking.packageName && (
                <p className="text-ds-muted">Package: <strong className="text-ds-ink">{booking.packageName}</strong></p>
              )}
              <p className="text-ds-muted">
                Driver: <strong className="text-ds-ink">{booking.driverRequired ? 'With Driver' : 'Self-Drive'}</strong>
              </p>
              <div className="pt-1 flex flex-wrap gap-3 text-ds-ink font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Gauge className="h-3.5 w-3.5 text-ds-royal" />
                  Pickup: {booking.pickupMileage != null ? `${Number(booking.pickupMileage).toLocaleString()} km` : 'N/A'}
                </span>
                {isReturnBill && (
                  <>
                    <span>
                      Return: {booking.returnMileage != null ? `${Number(booking.returnMileage).toLocaleString()} km` : 'N/A'}
                    </span>
                    <span className="text-ds-royal font-bold">
                      Driven: {Number(booking.distanceDriven || 0).toLocaleString()} km
                    </span>
                  </>
                )}
              </div>
              {isReturnBill && booking.returnCondition && (
                <p className="text-ds-muted">Return Condition: <strong className="text-ds-ink">{booking.returnCondition}</strong></p>
              )}
            </div>
          </div>

          {/* Charges Breakdown */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-ds-muted">
              Charges Breakdown
            </div>
            <div className="divide-y divide-slate-100 px-4 text-xs">
              <div className="py-3 flex justify-between items-center">
                <span className="font-semibold text-ds-ink">
                  Base Vehicle Rental {booking.driverRequired ? '(Includes Driver)' : ''}
                </span>
                <span className="font-bold text-ds-ink">{formatMoney(baseRental)}</span>
              </div>

              {additionalCharges.map((charge, idx) => (
                <div key={idx} className="py-2.5 flex justify-between items-center text-ds-muted">
                  <span>Additional Charge: {charge.description}</span>
                  <span className="font-semibold text-ds-ink">+{formatMoney(charge.amount)}</span>
                </div>
              ))}

              <div className="py-3 flex justify-between items-center text-sm font-extrabold text-ds-navy">
                <span>Grand Total</span>
                <span className="text-ds-royal text-base">{formatMoney(grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Payment History & Settlement */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-ds-muted flex justify-between">
              <span>Payment Records</span>
              {loadingPayments && <span className="text-[11px] font-normal">Loading...</span>}
            </div>
            <div className="px-4 py-3 space-y-2 text-xs">
              {payments.length === 0 ? (
                <p className="text-ds-muted">No recorded payments yet for this booking.</p>
              ) : (
                <div className="space-y-1.5">
                  {payments.map((p) => (
                    <div key={p.paymentId} className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0">
                      <div>
                        <span className="font-semibold text-ds-ink">{p.paymentType}</span>
                        <span className="text-ds-muted"> ({p.paymentMethod}) &bull; {p.paymentStatus}</span>
                        {p.description && <p className="text-[11px] text-ds-muted">{p.description}</p>}
                      </div>
                      <span className="font-bold text-ds-ink">{formatMoney(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-200 pt-2.5 space-y-1">
                <div className="flex justify-between">
                  <span className="text-ds-muted">Total Paid (Rental & Additional)</span>
                  <span className="font-bold text-emerald-700">{formatMoney(rentalAndExtraPaid)}</span>
                </div>
                {pendingAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-amber-700">Pending Payment Confirmation</span>
                    <span className="font-bold text-amber-700">{formatMoney(pendingAmount)}</span>
                  </div>
                )}
                {depositHeld > 0 && (
                  <div className="flex justify-between">
                    <span className="text-ds-muted">Refundable Security Deposit Held</span>
                    <span className="font-semibold text-ds-ink">{formatMoney(depositHeld)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1.5 text-sm font-extrabold">
                  <span className="text-ds-navy">Remaining Balance Due</span>
                  {balanceDue === 0 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" /> Paid in Full (LKR 0.00)
                    </span>
                  ) : (
                    <span className="text-rose-600">{formatMoney(balanceDue)}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {(booking.handoverDetails?.notes || booking.returnNotes) && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-ds-muted space-y-1">
              {booking.handoverDetails?.notes && (
                <p><strong>Handover Notes:</strong> {booking.handoverDetails.notes}</p>
              )}
              {booking.returnNotes && (
                <p><strong>Return Notes:</strong> {booking.returnNotes}</p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 print:hidden">
            <Button variant="secondary" onClick={handlePrint}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
            <Button onClick={onClose}>Close</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
