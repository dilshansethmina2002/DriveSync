import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  FileUp,
  MapPin,
  Package,
  Play,
  Search,
  StickyNote,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import Button from '../ui/Button';
import apiClient from '../../api/apiClient';
import { getErrorMessage } from '../../api/httpClient';
import { formatMoney } from '../../utils/format';

const DRIVER_DAILY_FEE = 3500;

const INPUT_CLASS =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-xs font-medium text-ds-ink transition outline-none focus:border-ds-royal focus:bg-white focus:ring-2 focus:ring-ds-royal/15';

const LABEL_CLASS = 'flex items-center gap-1.5 text-xs font-semibold text-ds-ink min-h-[18px]';

const toLocalDateInput = (date) => {
  const d = new Date(date);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().split('T')[0];
};

export default function ManualBookingModal({
  vehicles = [],
  users = [],
  onClose,
  onCreated,
  onUserCreated,
}) {
  const today = toLocalDateInput(new Date());
  const tomorrow = toLocalDateInput(Date.now() + 86400000);

  // Customer selection / creation state
  const [customerMode, setCustomerMode] = useState('search'); // 'search' | 'create'
  const [customerList, setCustomerList] = useState(users);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [tempPasswordInfo, setTempPasswordInfo] = useState(null);

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    address: '',
    licenseNumber: '',
  });
  const [newUserLicenseFile, setNewUserLicenseFile] = useState(null);
  const [creatingUser, setCreatingUser] = useState(false);

  // Booking fields
  const availableVehicles = useMemo(
    () => vehicles.filter((v) => v.isAvailable !== false && (v.status || 'Available') === 'Available'),
    [vehicles]
  );

  const [vehicleId, setVehicleId] = useState(availableVehicles[0]?._id || '');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(tomorrow);
  const [pickupTime, setPickupTime] = useState('09:00');
  const [returnTime, setReturnTime] = useState('18:00');
  const [pickupLocation, setPickupLocation] = useState(availableVehicles[0]?.location || '');
  const [packages, setPackages] = useState([]);
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [driverRequired, setDriverRequired] = useState(false);
  const [approveImmediately, setApproveImmediately] = useState(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCustomerList(users);
  }, [users]);

  useEffect(() => {
    apiClient
      .get('/catalog/packages')
      .then((res) => setPackages(res.data?.data || []))
      .catch(() => setPackages([]));
  }, []);

  const selectedVehicle = useMemo(
    () => availableVehicles.find((v) => v._id === vehicleId) || null,
    [availableVehicles, vehicleId]
  );

  useEffect(() => {
    if (selectedVehicle && !pickupLocation) {
      setPickupLocation(selectedVehicle.location || '');
    }
  }, [selectedVehicle]);

  const handleVehicleChange = (nextId) => {
    setVehicleId(nextId);
    const v = availableVehicles.find((item) => item._id === nextId);
    if (v?.location) setPickupLocation(v.location);
  };

  const handleSearchUsers = async (e) => {
    if (e) e.preventDefault();
    setSearchingUsers(true);
    try {
      const res = await apiClient.get('/auth/admin/users', {
        params: searchQuery.trim() ? { search: searchQuery.trim() } : {},
      });
      setCustomerList(res.data?.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSearchingUsers(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = customerList.filter((u) => u.isActive !== false);
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (u) =>
          String(u.name || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q) ||
          String(u.phone || '').toLowerCase().includes(q) ||
          String(u.licenseNumber || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [customerList, searchQuery]);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    if (!newUser.name.trim() || !newUser.email.trim()) {
      return toast.error('Customer name and email are required.');
    }

    setCreatingUser(true);
    try {
      const formData = new FormData();
      formData.append('name', newUser.name.trim());
      formData.append('email', newUser.email.trim());
      formData.append('phone', newUser.phone.trim());
      formData.append('address', newUser.address.trim());
      formData.append('licenseNumber', newUser.licenseNumber.trim());
      if (newUser.password.trim()) {
        formData.append('password', newUser.password.trim());
      }
      if (newUserLicenseFile) {
        formData.append('document', newUserLicenseFile);
      }

      const res = await apiClient.post('/auth/admin/users', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const created = res.data?.data;
      const tempPass = res.data?.temporaryPassword || null;
      if (created) {
        setCustomerList((prev) => [created, ...prev]);
        setSelectedCustomer(created);
        setTempPasswordInfo(tempPass ? { email: created.email, password: tempPass } : null);
        onUserCreated?.(created);
        toast.success(`Customer account created & selected (${created.name})`);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreatingUser(false);
    }
  };

  const selectedPackage = packages.find((p) => p._id === selectedPackageId) || null;

  const getDays = () => {
    if (!startDate || !endDate) return 0;
    const s = new Date(`${startDate}T${pickupTime || '09:00'}`);
    const e = new Date(`${endDate}T${returnTime || '18:00'}`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return 0;
    const diff = Math.round((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  };

  const days = getDays();
  const baseRental = days * (selectedVehicle?.dailyRate || 0);
  const driverCost = driverRequired ? days * DRIVER_DAILY_FEE : 0;
  const subtotal = baseRental + driverCost;
  const discountAmount = selectedPackage?.discountPercent
    ? Math.round((subtotal * selectedPackage.discountPercent) / 100)
    : 0;
  const packageFlatPrice = selectedPackage?.price ? Number(selectedPackage.price) : 0;
  const totalPrice = Math.max(0, subtotal - discountAmount + packageFlatPrice);

  const submitBooking = async (startHandover = false) => {
    if (!selectedCustomer?._id) {
      return toast.error('Please search and select a customer, or create a new customer account first.');
    }
    if (!selectedVehicle?._id) {
      return toast.error('Please select an available vehicle.');
    }
    if (days <= 0) {
      return toast.error('Return date & time must be after pickup date & time.');
    }

    setSubmitting(true);
    try {
      const targetStatus = startHandover || approveImmediately ? 'Booked' : 'Temporary Booking';
      const res = await apiClient.post('/bookings', {
        userId: selectedCustomer._id,
        vehicleId: selectedVehicle._id,
        startDate,
        endDate,
        pickupTime,
        returnTime,
        pickupLocation,
        packageId: selectedPackage?._id || null,
        packageName: selectedPackage?.name || '',
        driverRequired,
        notes,
        totalPrice,
        status: targetStatus,
      });

      const booking = res.data?.data;
      toast.success(
        startHandover
          ? 'Manual booking created! Opening handover bill...'
          : `Manual booking created (${targetStatus})!`
      );
      window.dispatchEvent(new Event('drivesync:vehicles-updated'));
      onCreated({ booking, customer: selectedCustomer, startHandover });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ds-navy/65 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl bg-white shadow-2xl border border-slate-200/80 overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0A1F44] via-ds-navy to-ds-royal px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <Car className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-tight">Manual Walk-in Booking</h3>
              <p className="text-xs text-blue-100/90">
                Select or create a customer account, pick a vehicle, and confirm reservation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-white/80 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto text-sm bg-slate-50/40">
          {/* 1. Customer Account Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-6 w-6 place-items-center rounded-lg bg-ds-royal/10 text-xs font-extrabold text-ds-royal">
                  1
                </span>
                <p className="text-xs font-extrabold uppercase tracking-wider text-ds-navy">
                  Customer Account
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
                <button
                  type="button"
                  onClick={() => setCustomerMode('search')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    customerMode === 'search'
                      ? 'bg-white text-ds-royal shadow-xs'
                      : 'text-ds-muted hover:text-ds-ink'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" /> Search Existing
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode('create')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    customerMode === 'create'
                      ? 'bg-white text-ds-royal shadow-xs'
                      : 'text-ds-muted hover:text-ds-ink'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" /> Create New Account
                </button>
              </div>
            </div>

            {selectedCustomer && (
              <div className="rounded-xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    Selected: {selectedCustomer.name}
                  </p>
                  <p className="text-emerald-800/90 mt-0.5 pl-5">
                    {selectedCustomer.email}
                    {selectedCustomer.phone ? ` • ${selectedCustomer.phone}` : ''}
                    {selectedCustomer.licenseNumber ? ` • License: ${selectedCustomer.licenseNumber}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(null);
                    setTempPasswordInfo(null);
                  }}
                  className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                >
                  Change
                </button>
              </div>
            )}

            {tempPasswordInfo && (
              <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-ds-navy">
                Temporary login created for <strong>{tempPasswordInfo.email}</strong> — Password:{' '}
                <code className="rounded-md bg-white border border-blue-200 px-2 py-0.5 font-mono font-bold">
                  {tempPasswordInfo.password}
                </code>
              </div>
            )}

            {customerMode === 'search' ? (
              <div className="space-y-3">
                <form onSubmit={handleSearchUsers} className="flex gap-2">
                  <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 h-10 focus-within:border-ds-royal focus-within:bg-white focus-within:ring-2 focus-within:ring-ds-royal/15 transition">
                    <Search className="h-4 w-4 text-ds-muted shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by name, email, phone, or license number..."
                      className="w-full bg-transparent text-xs font-medium text-ds-ink outline-none"
                    />
                  </div>
                  <Button type="submit" size="sm" variant="secondary" className="h-10 px-4" disabled={searchingUsers}>
                    {searchingUsers ? 'Searching...' : 'Search'}
                  </Button>
                </form>

                {filteredCustomers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-ds-muted flex items-center justify-between">
                    <span>No matching customer accounts found.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode('create');
                        if (searchQuery.includes('@')) {
                          setNewUser((p) => ({ ...p, email: searchQuery.trim() }));
                        } else if (searchQuery.trim()) {
                          setNewUser((p) => ({ ...p, name: searchQuery.trim() }));
                        }
                      }}
                      className="font-bold text-ds-royal hover:underline cursor-pointer"
                    >
                      + Create Account Instead
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-44 overflow-y-auto pr-1">
                    {filteredCustomers.map((u) => {
                      const active = selectedCustomer?._id === u._id;
                      const docStatus = u.documentStatus || (u.isVerified ? 'Verified' : 'Not Submitted');
                      return (
                        <button
                          key={u._id}
                          type="button"
                          onClick={() => setSelectedCustomer(u)}
                          className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                            active
                              ? 'border-ds-royal bg-ds-royal/5 ring-2 ring-ds-royal/15'
                              : 'border-slate-200 bg-white hover:border-ds-royal/40 hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-ds-ink truncate">{u.name}</span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                docStatus === 'Verified'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : docStatus === 'Pending'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {docStatus}
                            </span>
                          </div>
                          <p className="text-[11px] text-ds-muted truncate mt-0.5">{u.email}</p>
                          {(u.phone || u.licenseNumber) && (
                            <p className="text-[10px] text-ds-muted truncate mt-0.5">
                              {u.phone || 'No phone'}
                              {u.licenseNumber ? ` • Lic: ${u.licenseNumber}` : ''}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleCreateCustomer} className="space-y-3.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={LABEL_CLASS}>Full Name *</label>
                    <input
                      type="text"
                      required
                      value={newUser.name}
                      onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                      placeholder="Kamal Perera"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Email Address *</label>
                    <input
                      type="email"
                      required
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      placeholder="kamal@example.com"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Phone Number</label>
                    <input
                      type="text"
                      value={newUser.phone}
                      onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                      placeholder="0771234567"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>
                      Password <span className="text-ds-muted font-normal">(auto-generated if blank)</span>
                    </label>
                    <input
                      type="text"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      placeholder="Optional temporary password"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Driving License No (Optional)</label>
                    <input
                      type="text"
                      value={newUser.licenseNumber}
                      onChange={(e) => setNewUser({ ...newUser, licenseNumber: e.target.value })}
                      placeholder="B1234567"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>License Photo / PDF (Optional)</label>
                    <label className="mt-1.5 flex h-10 items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3.5 text-xs text-ds-muted cursor-pointer hover:border-ds-royal hover:bg-white transition">
                      <FileUp className="h-4 w-4 text-ds-royal shrink-0" />
                      <span className="truncate font-medium">
                        {newUserLicenseFile ? newUserLicenseFile.name : 'Choose License Image / PDF'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => setNewUserLicenseFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <Button type="submit" size="sm" disabled={creatingUser}>
                    <UserPlus className="h-3.5 w-3.5" />
                    {creatingUser ? 'Creating Account...' : 'Create & Select Customer'}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* 2. Vehicle & Rental Details Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-ds-royal/10 text-xs font-extrabold text-ds-royal">
                2
              </span>
              <p className="text-xs font-extrabold uppercase tracking-wider text-ds-navy">
                Vehicle &amp; Rental Details
              </p>
            </div>

            {/* Vehicle Dropdown */}
            <div>
              <label className={LABEL_CLASS}>
                <Car className="h-3.5 w-3.5 text-ds-royal" /> Select Available Vehicle
              </label>
              {availableVehicles.length === 0 ? (
                <p className="mt-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  No available vehicles right now.
                </p>
              ) : (
                <select
                  value={vehicleId}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                  className={`${INPUT_CLASS} font-bold`}
                >
                  {availableVehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.brand} {v.model} ({v.year}) — {v.location} — {formatMoney(v.dailyRate)}/day
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Dates & Times Row - Aligned labels + uniform h-10 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className={LABEL_CLASS}>
                  <Calendar className="h-3.5 w-3.5 text-ds-royal" /> Pickup Date
                </label>
                <input
                  type="date"
                  min={today}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  <Clock className="h-3.5 w-3.5 text-ds-royal" /> Pickup Time
                </label>
                <input
                  type="time"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  <Calendar className="h-3.5 w-3.5 text-ds-royal" /> Return Date
                </label>
                <input
                  type="date"
                  min={startDate || today}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  <Clock className="h-3.5 w-3.5 text-ds-royal" /> Return Time
                </label>
                <input
                  type="time"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Location, Package, Driver Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
              <div>
                <label className={LABEL_CLASS}>
                  <MapPin className="h-3.5 w-3.5 text-ds-royal" /> Pickup Location
                </label>
                <input
                  type="text"
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                  placeholder="Colombo / Galle"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  <Package className="h-3.5 w-3.5 text-ds-royal" /> Rental Package
                </label>
                <select
                  value={selectedPackageId}
                  onChange={(e) => setSelectedPackageId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Standard Daily Rate</option>
                  {packages.map((pkg) => (
                    <option key={pkg._id} value={pkg._id}>
                      {pkg.name} ({pkg.discountPercent > 0 ? `${pkg.discountPercent}% OFF` : formatMoney(pkg.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  <UserCheck className="h-3.5 w-3.5 text-ds-royal" /> Chauffeur Option
                </label>
                <label
                  className={`mt-1.5 flex h-10 w-full items-center gap-2.5 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer ${
                    driverRequired
                      ? 'border-ds-royal bg-ds-royal/5 text-ds-royal'
                      : 'border-slate-200 bg-slate-50/70 text-ds-ink hover:border-ds-royal/40'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={driverRequired}
                    onChange={(e) => setDriverRequired(e.target.checked)}
                    className="h-4 w-4 accent-ds-royal rounded"
                  />
                  <span>Add Driver (+LKR 3,500/day)</span>
                </label>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className={LABEL_CLASS}>
                <StickyNote className="h-3.5 w-3.5 text-ds-royal" /> Booking Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special customer instructions, ID notes, or requests..."
                className={INPUT_CLASS}
              />
            </div>

            {/* Approval Toggle + Estimated Price Strip */}
            <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-slate-50 via-blue-50/40 to-blue-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-start sm:items-center gap-2.5 text-xs text-ds-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveImmediately}
                  onChange={(e) => setApproveImmediately(e.target.checked)}
                  className="mt-0.5 sm:mt-0 h-4 w-4 accent-ds-royal rounded"
                />
                <span>
                  <strong className="text-ds-navy">Approve immediately as Booked</strong>
                  <span className="block text-[11px] text-ds-muted">
                    Uncheck to save as Temporary Booking first
                  </span>
                </span>
              </label>

              <div className="sm:text-right border-t sm:border-t-0 border-blue-100 pt-2 sm:pt-0">
                <p className="text-[11px] font-semibold text-ds-muted">
                  Estimated Total ({days} {days === 1 ? 'day' : 'days'})
                  {driverRequired && days > 0 ? ' • incl. driver' : ''}
                  {discountAmount > 0 ? ` • -${selectedPackage?.discountPercent}% pkg` : ''}
                </p>
                <p className="text-xl font-extrabold text-ds-royal tracking-tight">
                  {formatMoney(totalPrice)}
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting || !selectedCustomer || !selectedVehicle || days <= 0}
              onClick={() => submitBooking(false)}
            >
              {submitting ? 'Creating...' : 'Create Booking'}
            </Button>
            <Button
              type="button"
              disabled={submitting || !selectedCustomer || !selectedVehicle || days <= 0}
              onClick={() => submitBooking(true)}
            >
              <Play className="h-4 w-4" />
              {submitting ? 'Processing...' : 'Create & Handover Now'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
