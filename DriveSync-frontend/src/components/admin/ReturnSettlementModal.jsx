import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { CheckCircle2, Gauge, Plus, ReceiptText, Trash2, Undo2, X } from 'lucide-react';
import Button from '../ui/Button';
import apiClient from '../../api/apiClient';
import { getErrorMessage } from '../../api/httpClient';
import { CURRENCY, PAYMENT_METHODS, VEHICLE_CONDITIONS } from '../../config/appConfig';
import { formatMoney, shortId } from '../../utils/format';

export default function ReturnSettlementModal({ booking, vehicle, customer, onClose, onComplete }) {
  const pickupMileage = Number(booking?.pickupMileage ?? vehicle?.mileage ?? 0);

  const [returnMileage, setReturnMileage] = useState(String(pickupMileage));
  const [returnCondition, setReturnCondition] = useState('Good');
  const [nextVehicleStatus, setNextVehicleStatus] = useState('Available');
  const [additionalCharges, setAdditionalCharges] = useState([]);
  const [returnNotes, setReturnNotes] = useState('');

  const [collectPayment, setCollectPayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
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

  const forcedMaintenance = ['Poor', 'Damaged'].includes(returnCondition);
  const effectiveNextStatus = forcedMaintenance ? 'Under Maintenance' : nextVehicleStatus;

  const mileageNum = Number(returnMileage || 0);
  const distanceDriven = Math.max(0, mileageNum - pickupMileage);
  const baseRental = Number(booking.totalPrice || 0);
  const additionalTotal = additionalCharges.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const grandTotal = Math.round((baseRental + additionalTotal) * 100) / 100;

  const alreadyPaid = (summary?.payments || [])
    .filter((p) => p.paymentStatus === 'Successful' && p.paymentType !== 'Security Deposit')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const balanceBeforeNow = Math.max(0, Math.round((grandTotal - alreadyPaid) * 100) / 100);

  useEffect(() => {
    if (balanceBeforeNow > 0 && !collectPayment) {
      setPaymentAmount(String(balanceBeforeNow));
    }
  }, [balanceBeforeNow]);

  const addChargeRow = () => {
    setAdditionalCharges((prev) => [...prev, { description: '', amount: '' }]);
  };

  const updateChargeRow = (idx, field, value) => {
    setAdditionalCharges((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const removeChargeRow = (idx) => {
    setAdditionalCharges((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (returnMileage === '' || Number.isNaN(mileageNum) || mileageNum < pickupMileage) {
      return toast.error(`Return mileage must be at least ${pickupMileage.toLocaleString()} km`);
    }

    const validCharges = additionalCharges
      .filter((c) => c.description.trim() && Number(c.amount) > 0)
      .map((c) => ({ description: c.description.trim(), amount: Number(c.amount) }));

    setSaving(true);
    try {
      const res = await apiClient.post(`/bookings/${booking._id}/return`, {
        returnMileage: mileageNum,
        returnCondition,
        additionalCharges: validCharges,
        returnNotes: returnNotes.trim(),
        nextVehicleStatus: effectiveNextStatus,
      });

      const updatedBooking = res.data?.data;

      const amt = Math.round(Number(paymentAmount || 0) * 100) / 100;
      if (collectPayment && amt > 0) {
        const paymentType = !summary?.rentalPaid && amt === baseRental ? 'Rental Payment' : 'Additional Charge';
        try {
          const payRes = await apiClient.post('/payments', {
            bookingId: booking._id,
            customerId: booking.userId,
            vehicleId: booking.vehicleId,
            amount: amt,
            currency: CURRENCY,
            paymentMethod,
            paymentType,
            description: `Return settlement payment (${updatedBooking?.finalBillNumber || shortId(booking._id)})`,
          });

          const createdPay = payRes.data?.data;
          if (paymentMethod === 'Cash' && createdPay?.paymentId && createdPay.paymentStatus === 'Pending') {
            await apiClient.patch(`/payments/${createdPay.paymentId}/status`, {
              status: 'Successful',
              note: 'Cash collected at vehicle return counter',
            });
          }
        } catch (payErr) {
          toast.error(`Return saved, but payment recording failed: ${getErrorMessage(payErr)}`);
        }
      }

      toast.success('Vehicle return processed & final bill issued!');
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
              <Undo2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold">Vehicle Return, Additions & Final Bill</h3>
              <p className="text-xs text-blue-100">
                Booking #{shortId(booking._id)} &bull;{' '}
                {booking.handoverDetails?.customerName || customer?.name || 'Customer'} &bull;{' '}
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
          {/* Odometer & Condition */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-ds-surface p-3">
              <p className="text-[11px] font-semibold text-ds-muted">Pickup Mileage</p>
              <p className="text-base font-extrabold text-ds-ink mt-0.5">
                {pickupMileage.toLocaleString()} km
              </p>
            </div>
            <div>
              <label className="text-xs font-semibold text-ds-ink flex items-center gap-1">
                <Gauge className="h-3.5 w-3.5 text-ds-royal" /> Return Mileage (km)
              </label>
              <input
                type="number"
                min={pickupMileage}
                required
                value={returnMileage}
                onChange={(e) => setReturnMileage(e.target.value)}
                className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-ds-royal/30"
              />
            </div>
            <div className="rounded-xl bg-blue-50 border border-blue-100 p-3">
              <p className="text-[11px] font-semibold text-ds-royal">Distance Driven</p>
              <p className="text-base font-extrabold text-ds-navy mt-0.5">
                {distanceDriven.toLocaleString()} km
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ds-ink">Vehicle Condition on Return</label>
              <select
                value={returnCondition}
                onChange={(e) => setReturnCondition(e.target.value)}
                className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none"
              >
                {VEHICLE_CONDITIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-ds-ink">Vehicle Status After Return</label>
              <select
                value={effectiveNextStatus}
                disabled={forcedMaintenance}
                onChange={(e) => setNextVehicleStatus(e.target.value)}
                className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none disabled:opacity-70"
              >
                <option value="Available">Available (Ready to Rent)</option>
                <option value="Under Maintenance">Under Maintenance</option>
              </select>
              {forcedMaintenance && (
                <p className="text-[11px] text-rose-600 mt-0.5">
                  Poor/Damaged vehicles automatically move to Under Maintenance.
                </p>
              )}
            </div>
          </div>

          {/* Additional Charges */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ds-navy">
                  Additional Charges (Extra km, Fuel, Late Fee, Damage...)
                </p>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={addChargeRow}>
                <Plus className="h-3.5 w-3.5" /> Add Addition
              </Button>
            </div>

            {additionalCharges.length === 0 ? (
              <p className="text-xs text-ds-muted">No additional charges added. Click "Add Addition" if applicable.</p>
            ) : (
              <div className="space-y-2">
                {additionalCharges.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Description (e.g., Extra 40 km / Fuel)"
                      value={row.description}
                      onChange={(e) => updateChargeRow(idx, 'description', e.target.value)}
                      className="flex-1 rounded-xl bg-ds-surface px-3 py-2 text-xs outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Amount"
                      value={row.amount}
                      onChange={(e) => updateChargeRow(idx, 'amount', e.target.value)}
                      className="w-32 rounded-xl bg-ds-surface px-3 py-2 text-xs font-bold outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeChargeRow(idx)}
                      className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Settlement Totals */}
          <div className="rounded-xl bg-ds-surface p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-ds-muted">
              <span>Base Rental Amount</span>
              <span className="font-semibold text-ds-ink">{formatMoney(baseRental)}</span>
            </div>
            <div className="flex justify-between text-ds-muted">
              <span>Additional Charges Total</span>
              <span className="font-semibold text-ds-ink">+{formatMoney(additionalTotal)}</span>
            </div>
            <div className="flex justify-between font-bold text-ds-navy border-t border-slate-200 pt-1.5">
              <span>Grand Total</span>
              <span>{formatMoney(grandTotal)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Already Paid (Online / Pickup)</span>
              <span>-{formatMoney(alreadyPaid)}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-extrabold text-ds-navy border-t border-slate-200 pt-1.5">
              <span>Balance Due</span>
              <span className={balanceBeforeNow > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                {balanceBeforeNow > 0 ? formatMoney(balanceBeforeNow) : (
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-4 w-4" /> Settled</span>
                )}
              </span>
            </div>
          </div>

          {/* Payment Collected at Return */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-ds-ink cursor-pointer">
              <input
                type="checkbox"
                checked={collectPayment}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setCollectPayment(checked);
                  if (checked && !paymentAmount && balanceBeforeNow > 0) {
                    setPaymentAmount(String(balanceBeforeNow));
                  }
                }}
                className="h-4 w-4 accent-ds-royal rounded"
              />
              Add Payment Collected at Return (Remaining Balance / Additions)
            </label>

            {collectPayment && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-ds-ink">Payment Amount ({CURRENCY})</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required={collectPayment}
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

          <div>
            <label className="text-xs font-semibold text-ds-ink">Return Inspection Notes</label>
            <textarea
              rows="2"
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              placeholder="Optional return inspection notes..."
              className="mt-1 w-full rounded-xl bg-ds-surface px-3.5 py-2 text-sm outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <ReceiptText className="h-4 w-4" />
              {saving ? 'Completing Return...' : 'Complete Return & Issue Final Bill'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
