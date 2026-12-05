import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Car, Gauge, ReceiptText, UserCheck, X } from 'lucide-react';
import Button from '../ui/Button';
import apiClient from '../../api/apiClient';
import { getErrorMessage } from '../../api/httpClient';
import { CURRENCY, PAYMENT_METHODS } from '../../config/appConfig';
import { formatMoney, shortId } from '../../utils/format';

export default function HandoverModal({ booking, vehicle, customer, onClose, onComplete }) {
  const [form, setForm] = useState({
    customerName: booking?.handoverDetails?.customerName || customer?.name || '',
    customerPhone: booking?.handoverDetails?.customerPhone || customer?.phone || '',
    customerEmail: booking?.handoverDetails?.customerEmail || customer?.email || '',
    licenseNumber: booking?.handoverDetails?.licenseNumber || customer?.licenseNumber || '',
    pickupLocation: booking?.pickupLocation || vehicle?.location || '',
    driverRequired: Boolean(booking?.driverRequired),
    totalPrice: String(booking?.totalPrice ?? 0),
    pickupMileage: String(booking?.pickupMileage ?? vehicle?.mileage ?? 0),
    notes: booking?.notes || '',
  });

  const [collectPayment, setCollectPayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(String(booking?.totalPrice ?? 0));
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0] || 'Bank Transfer');
  const [summary, setSummary] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!booking?._id) return;
    apiClient
      .get(`/payments/booking/${booking._id}/summary`)
      .then((res) => setSummary(res.data?.data || null))
      .catch(() => setSummary(null));
  }, [booking?._id]);

  if (!booking) return null;

  const handleChange = (field) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      return toast.error('Customer name is required');
    }
    if (form.pickupMileage === '' || Number(form.pickupMileage) < 0) {
      return toast.error('Please enter a valid pickup mileage');
    }

    setSaving(true);
    try {
      const res = await apiClient.post(`/bookings/${booking._id}/handover`, {
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        customerEmail: form.customerEmail.trim(),
        licenseNumber: form.licenseNumber.trim(),
        pickupLocation: form.pickupLocation.trim(),
        driverRequired: form.driverRequired,
        totalPrice: Number(form.totalPrice) || 0,
        pickupMileage: Number(form.pickupMileage),
        notes: form.notes.trim(),
      });

      const updatedBooking = res.data?.data;

      if (collectPayment && Number(paymentAmount) > 0) {
        const amt = Math.round(Number(paymentAmount) * 100) / 100;
        const bookingTotal = Number(updatedBooking?.totalPrice ?? form.totalPrice ?? 0);
        const paymentType = !summary?.rentalPaid && amt === bookingTotal ? 'Rental Payment' : 'Additional Charge';

        try {
          const payRes = await apiClient.post('/payments', {
            bookingId: booking._id,
            customerId: booking.userId,
            vehicleId: booking.vehicleId,
            amount: amt,
            currency: CURRENCY,
            paymentMethod,
            paymentType,
            description: `Counter payment at pickup handover (${updatedBooking?.pickupBillNumber || shortId(booking._id)})`,
          });

          const createdPay = payRes.data?.data;
          if (paymentMethod === 'Cash' && createdPay?.paymentId && createdPay.paymentStatus === 'Pending') {
            await apiClient.patch(`/payments/${createdPay.paymentId}/status`, {
              status: 'Successful',
              note: 'Cash collected at vehicle pickup counter',
            });
          }
        } catch (payErr) {
          toast.error(`Handover saved, but payment failed: ${getErrorMessage(payErr)}`);
        }
      }

      toast.success('Vehicle handover completed & pickup bill issued!');
      window.dispatchEvent(new Event('drivesync:vehicles-updated'));
      onComplete(updatedBooking);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ds-navy/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
        <div className="bg-gradient-to-r from-ds-navy to-ds-royal px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold">Vehicle Pickup Handover & Bill</h3>
              <p className="text-xs text-blue-100">
                Booking #{shortId(booking._id)} &bull;{' '}
                {vehicle ? `${vehicle.brand} ${vehicle.model}` : shortId(booking.vehicleId)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-sm">
          {summary && (
            <div className="rounded-xl bg-blue-50 border border-blue-100 px-4 py-2.5 text-xs text-ds-navy flex flex-wrap justify-between gap-2">
              <span>
                Online Paid Rental: <strong>{formatMoney(summary.totalRentalPaid || 0)}</strong>
              </span>
              <span>
                Deposit Held: <strong>{formatMoney(summary.depositHeld || 0)}</strong>
              </span>
            </div>
          )}

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ds-royal mb-2">
              Customer Details (Auto-filled — edit if needed)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-ds-ink">Customer Name</label>
                <input
                  type="text"
                  required
                  value={form.customerName}
                  onChange={handleChange('customerName')}
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ds-ink">Phone Number</label>
                <input
                  type="text"
                  value={form.customerPhone}
                  onChange={handleChange('customerPhone')}
                  placeholder="+94 7X XXX XXXX"
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ds-ink">Email</label>
                <input
                  type="email"
                  value={form.customerEmail}
                  onChange={handleChange('customerEmail')}
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ds-ink">Driving License Number</label>
                <input
                  type="text"
                  value={form.licenseNumber}
                  onChange={handleChange('licenseNumber')}
                  placeholder="B1234567"
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ds-royal mb-2 flex items-center gap-1.5">
              <Car className="h-3.5 w-3.5" /> Vehicle Handover & Odometer
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-ds-ink flex items-center gap-1">
                  <Gauge className="h-3.5 w-3.5 text-ds-royal" /> Pickup Mileage (km)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.pickupMileage}
                  onChange={handleChange('pickupMileage')}
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ds-ink">Pickup Location</label>
                <input
                  type="text"
                  value={form.pickupLocation}
                  onChange={handleChange('pickupLocation')}
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ds-ink">Rental Total (LKR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.totalPrice}
                  onChange={handleChange('totalPrice')}
                  className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-ds-royal/30"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-ds-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.driverRequired}
                  onChange={handleChange('driverRequired')}
                  className="h-4 w-4 accent-ds-royal rounded"
                />
                Include Driver
              </label>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-ds-ink">Handover Notes (fuel level, existing marks, etc.)</label>
            <textarea
              rows="2"
              value={form.notes}
              onChange={handleChange('notes')}
              placeholder="e.g., Full tank, spare tyre verified..."
              className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-ds-royal/30"
            />
          </div>

          {/* Optional Advance/Counter Payment at Pickup */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-ds-ink cursor-pointer">
              <input
                type="checkbox"
                checked={collectPayment}
                onChange={(e) => setCollectPayment(e.target.checked)}
                className="h-4 w-4 accent-ds-royal rounded"
              />
              Record Counter Payment Now (optional)
            </label>

            {collectPayment && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-ds-ink">Amount Collected ({CURRENCY})</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ds-ink">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <ReceiptText className="h-4 w-4" />
              {saving ? 'Issuing Pickup Bill...' : 'Confirm Handover & Issue Bill'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
