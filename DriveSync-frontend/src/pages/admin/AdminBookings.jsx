import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { CalendarCheck, Check, Play, Plus, ReceiptText, RefreshCw, Undo2, X } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import { EmptyState, Spinner } from '../../components/ui/States';
import HandoverModal from '../../components/admin/HandoverModal';
import ReturnSettlementModal from '../../components/admin/ReturnSettlementModal';
import ManualBookingModal from '../../components/admin/ManualBookingModal';
import BookingBillModal from '../../components/BookingBillModal';
import apiClient from '../../api/apiClient';
import { getErrorMessage } from '../../api/httpClient';
import { formatDate, formatMoney, shortId } from '../../utils/format';

const STATUS_FILTERS = ['All', 'Temporary Booking', 'Booked', 'Ongoing', 'Completed', 'Rejected', 'Cancelled'];

export default function AdminBookings() {
  const [bookings, setBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [users, setUsers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const [manualOpen, setManualOpen] = useState(false);
  const [handoverBooking, setHandoverBooking] = useState(null);
  const [returnBooking, setReturnBooking] = useState(null);
  const [billModal, setBillModal] = useState(null); // { booking, mode: 'pickup' | 'return' }

  const loadAll = async () => {
    setLoading(true);
    try {
      const [bRes, vRes, uRes] = await Promise.allSettled([
        apiClient.get('/bookings'),
        apiClient.get('/catalog'),
        apiClient.get('/auth/admin/users'),
      ]);

      setBookings(bRes.status === 'fulfilled' ? bRes.value.data?.data || [] : []);
      setVehicles(vRes.status === 'fulfilled' ? vRes.value.data?.data || [] : []);
      setUsers(uRes.status === 'fulfilled' ? uRes.value.data?.data || [] : []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const vehicleMap = useMemo(() => Object.fromEntries(vehicles.map((v) => [v._id, v])), [vehicles]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u._id, u])), [users]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return bookings;
    if (statusFilter === 'Temporary Booking') {
      return bookings.filter((b) => b.status === 'Temporary Booking' || b.status === 'Pending');
    }
    if (statusFilter === 'Booked') {
      return bookings.filter((b) => b.status === 'Booked' || b.status === 'Confirmed');
    }
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleApproveReject = async (bookingId, nextStatus) => {
    let rejectionReason = '';
    if (nextStatus === 'Rejected') {
      const input = window.prompt('Enter rejection reason (optional):', 'Vehicle unavailable or details incomplete');
      if (input === null) return;
      rejectionReason = input;
    }

    setUpdatingId(bookingId);
    try {
      await apiClient.patch(`/bookings/${bookingId}/status`, {
        status: nextStatus,
        ...(nextStatus === 'Rejected' && { rejectionReason }),
      });
      toast.success(
        nextStatus === 'Booked'
          ? 'Booking approved! Vehicle is now Booked.'
          : 'Booking rejected! Vehicle is back to Available.'
      );
      window.dispatchEvent(new Event('drivesync:vehicles-updated'));
      await loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking Approvals, Handover & Return Management"
        subtitle="Approve temporary bookings, process customer vehicle handovers with pickup mileage, and issue return settlement bills."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={loadAll} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setManualOpen(true)}>
              <Plus className="h-4 w-4" />
              Manual Rent / Walk-in
            </Button>
          </div>
        }
      />

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
              statusFilter === st
                ? 'bg-ds-royal text-white shadow-xs'
                : 'bg-white text-ds-ink border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <Card className="p-10 flex justify-center">
          <Spinner label="Loading bookings..." />
        </Card>
      ) : filteredBookings.length === 0 ? (
        <Card className="p-10">
          <EmptyState
            icon={CalendarCheck}
            title="No bookings found"
            description="There are no bookings matching the selected status filter."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-ds-surface text-xs font-bold uppercase tracking-wider text-ds-muted">
                <tr>
                  <th className="px-5 py-3.5">Booking</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Vehicle & Schedule</th>
                  <th className="px-5 py-3.5">Total / Mileage</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => {
                  const vehicle = vehicleMap[b.vehicleId];
                  const customer = userMap[b.userId];
                  const busy = updatingId === b._id;
                  const isTemp = b.status === 'Temporary Booking' || b.status === 'Pending';
                  const isBooked = b.status === 'Booked' || b.status === 'Confirmed';
                  const displayTotal = b.finalTotalPrice ?? b.totalPrice;

                  return (
                    <tr key={b._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-xs font-semibold text-ds-muted">
                        #{shortId(b._id)}
                        {b.packageName && (
                          <span className="block text-[11px] text-ds-royal font-bold mt-0.5">{b.packageName}</span>
                        )}
                        {(b.finalBillNumber || b.pickupBillNumber) && (
                          <span className="block text-[10px] font-mono text-ds-muted mt-0.5">
                            {b.finalBillNumber || b.pickupBillNumber}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-ds-ink text-xs">
                          {b.handoverDetails?.customerName || customer?.name || shortId(b.userId)}
                        </p>
                        <p className="text-[11px] text-ds-muted">
                          {b.handoverDetails?.customerPhone || customer?.phone || customer?.email || 'Customer'}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-bold text-ds-ink">
                          {vehicle ? `${vehicle.brand} ${vehicle.model}` : shortId(b.vehicleId)}
                        </p>
                        <p className="text-ds-muted mt-0.5">
                          {formatDate(b.startDate)} ({b.pickupTime || '09:00'}) &rarr; {formatDate(b.endDate)} ({b.returnTime || '18:00'})
                        </p>
                        {b.pickupLocation && (
                          <p className="text-[11px] text-ds-muted">Pickup: {b.pickupLocation}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-bold text-ds-ink text-sm">{formatMoney(displayTotal)}</p>
                        {b.pickupMileage != null && (
                          <p className="text-[11px] text-ds-muted mt-0.5">
                            Start: {Number(b.pickupMileage).toLocaleString()} km
                            {b.returnMileage != null ? ` → End: ${Number(b.returnMileage).toLocaleString()} km` : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {isTemp && (
                            <>
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => handleApproveReject(b._id, 'Booked')}
                                className="bg-emerald-600 hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => handleApproveReject(b._id, 'Rejected')}
                                className="text-rose-600 hover:bg-rose-50"
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </Button>
                            </>
                          )}
                          {isBooked && (
                            <Button
                              size="sm"
                              onClick={() => setHandoverBooking(b)}
                            >
                              <Play className="h-3.5 w-3.5" /> Handover & Bill
                            </Button>
                          )}
                          {b.status === 'Ongoing' && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setBillModal({ booking: b, mode: 'pickup' })}
                              >
                                <ReceiptText className="h-3.5 w-3.5" /> Pickup Bill
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => setReturnBooking(b)}
                                className="bg-emerald-600 hover:bg-emerald-700"
                              >
                                <Undo2 className="h-3.5 w-3.5" /> Return & Bill
                              </Button>
                            </>
                          )}
                          {b.status === 'Completed' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setBillModal({ booking: b, mode: 'return' })}
                            >
                              <ReceiptText className="h-3.5 w-3.5" /> Final Bill
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Manual Walk-in Booking Modal */}
      {manualOpen && (
        <ManualBookingModal
          vehicles={vehicles}
          users={users}
          onClose={() => setManualOpen(false)}
          onUserCreated={(createdUser) => {
            setUsers((prev) => [createdUser, ...prev]);
          }}
          onCreated={async ({ booking, startHandover }) => {
            setManualOpen(false);
            await loadAll();
            if (startHandover && booking) {
              setHandoverBooking(booking);
            }
          }}
        />
      )}

      {/* Handover Modal */}
      {handoverBooking && (
        <HandoverModal
          booking={handoverBooking}
          vehicle={vehicleMap[handoverBooking.vehicleId]}
          customer={userMap[handoverBooking.userId]}
          onClose={() => setHandoverBooking(null)}
          onComplete={async (updated) => {
            setHandoverBooking(null);
            await loadAll();
            setBillModal({ booking: updated, mode: 'pickup' });
          }}
        />
      )}

      {/* Return & Additions Modal */}
      {returnBooking && (
        <ReturnSettlementModal
          booking={returnBooking}
          vehicle={vehicleMap[returnBooking.vehicleId]}
          customer={userMap[returnBooking.userId]}
          onClose={() => setReturnBooking(null)}
          onComplete={async (updated) => {
            setReturnBooking(null);
            await loadAll();
            setBillModal({ booking: updated, mode: 'return' });
          }}
        />
      )}

      {/* Printable Pickup / Final Bill Modal */}
      {billModal && (
        <BookingBillModal
          booking={billModal.booking}
          vehicle={vehicleMap[billModal.booking.vehicleId]}
          customer={userMap[billModal.booking.userId]}
          mode={billModal.mode}
          onClose={() => setBillModal(null)}
        />
      )}
    </div>
  );
}
