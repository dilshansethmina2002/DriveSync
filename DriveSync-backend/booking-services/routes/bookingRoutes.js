import express from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { producer } from '../config/kafka.js';

const bookingRouter = express.Router();
const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || 'http://localhost:5002/api/catalog';
const FLEET_SERVICE_URL = process.env.FLEET_SERVICE_URL || 'http://localhost:5005/api/fleet';
const SERVICE_API_KEY = process.env.SERVICE_API_KEY || 'change_me_internal_service_key';

const generateBillNumber = (prefix) => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${datePart}-${rand}`;
};

const syncCatalogVehicle = async (vehicleId, payload) => {
  try {
    await fetch(`${CATALOG_SERVICE_URL}/${vehicleId}/availability`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-service-key': SERVICE_API_KEY,
        'x-calling-service': 'booking-service',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.warn(`[Booking Service] Catalog sync warning (${vehicleId}):`, err.message);
  }
};

const syncFleetBestEffort = async (pathSuffix, method, body, authHeader) => {
  if (!authHeader) return;
  try {
    await fetch(`${FLEET_SERVICE_URL}${pathSuffix}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.warn(`[Booking Service] Fleet sync warning (${pathSuffix}):`, err.message);
  }
};

const mapBookingStatusToVehicle = (bookingStatus) => {
  if (bookingStatus === 'Temporary Booking' || bookingStatus === 'Pending') {
    return { status: 'Temporary Booking', isAvailable: false };
  }
  if (bookingStatus === 'Booked' || bookingStatus === 'Confirmed') {
    return { status: 'Booked', isAvailable: false };
  }
  if (bookingStatus === 'Ongoing') {
    return { status: 'Rented', isAvailable: false };
  }
  if (['Completed', 'Cancelled', 'Rejected'].includes(bookingStatus)) {
    return { status: 'Available', isAvailable: true };
  }
  return null;
};

// 1. Create a reservation with availability & date collision checks
bookingRouter.post('/', verifyToken, async (req, res) => {
  try {
    const {
      vehicleId,
      startDate,
      endDate,
      pickupTime,
      returnTime,
      pickupLocation,
      packageId,
      packageName,
      driverRequired,
      notes,
      totalPrice,
      status: requestedStatus
    } = req.body;
    // Allow Admin / Staff to create a booking on behalf of a specific customer userId
    const isStaff = req.user && ['Admin', 'Fleet Manager', 'Service'].includes(req.user.role);
    const userId = isStaff && req.body.userId
      ? req.body.userId
      : (req.user?.id || req.user?._id || req.body.userId);

    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required.' });
    }

    if (!vehicleId) {
      return res.status(400).json({ success: false, message: 'Vehicle ID is required.' });
    }

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid User ID format.' });
    }

    if (!mongoose.isValidObjectId(vehicleId)) {
      return res.status(400).json({ success: false, message: 'Invalid Vehicle ID format.' });
    }

    const parseDateTime = (dateStr, timeStr, fallbackTime) => {
      if (!dateStr) return new Date(NaN);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return new Date(`${dateStr}T${timeStr || fallbackTime}:00`);
      }
      return new Date(dateStr);
    };

    const requestedStart = parseDateTime(startDate, pickupTime, '09:00');
    const requestedEnd = parseDateTime(endDate, returnTime, '18:00');

    if (isNaN(requestedStart.getTime()) || isNaN(requestedEnd.getTime()) || requestedStart >= requestedEnd) {
      return res.status(400).json({ success: false, message: 'Invalid dates/times: Return date & time must be after pickup.' });
    }

    // Step 1: Verify vehicle availability in Catalog Service (Port 5002)
    try {
      const catalogRes = await fetch(`${CATALOG_SERVICE_URL}/${vehicleId}/availability`);
      if (!catalogRes.ok) {
        return res.status(404).json({
          success: false,
          message: 'Vehicle not found in catalog or catalog service error.'
        });
      }
      const catalogData = await catalogRes.json();
      if (!catalogData.available) {
        return res.status(400).json({
          success: false,
          message: catalogData.message || 'Vehicle is currently unavailable for booking.'
        });
      }
    } catch (catalogErr) {
      console.warn(`[Booking Service] Warning: Unable to reach Catalog Service at ${CATALOG_SERVICE_URL}:`, catalogErr.message);
      // If catalog service is unreachable during local testing, proceed with date collision checks
    }

    // Step 2: Check for date collisions (Double booking prevention algorithm)
    // Overlap condition: Existing active booking starts before requested end AND ends after requested start
    const conflictingBooking = await Booking.findOne({
      vehicleId,
      status: { $in: ['Temporary Booking', 'Booked', 'Pending', 'Confirmed', 'Ongoing'] },
      startDate: { $lt: requestedEnd },
      endDate: { $gt: requestedStart }
    });

    if (conflictingBooking) {
      return res.status(409).json({
        success: false,
        message: 'Vehicle is already booked for the selected dates.'
      });
    }

    const initialStatus =
      isStaff && ['Booked', 'Temporary Booking'].includes(requestedStatus)
        ? requestedStatus
        : 'Temporary Booking';

    // Step 3: Save Reservation as Temporary Booking (or Booked when Admin creates walk-in directly)
    const newBooking = new Booking({
      userId,
      vehicleId,
      startDate: requestedStart,
      endDate: requestedEnd,
      pickupTime: pickupTime || '09:00',
      returnTime: returnTime || '18:00',
      pickupLocation: pickupLocation || '',
      packageId: mongoose.isValidObjectId(packageId) ? packageId : null,
      packageName: packageName || '',
      driverRequired: Boolean(driverRequired),
      notes: notes || '',
      totalPrice: Number(totalPrice) || 0,
      status: initialStatus
    });

    const savedBooking = await newBooking.save();

    // Sync vehicle status in Catalog Service ('Temporary Booking' or 'Booked')
    const vehicleSync = mapBookingStatusToVehicle(initialStatus);
    if (vehicleSync) {
      await syncCatalogVehicle(vehicleId, vehicleSync);
    }

    // Step 4: Publish 'booking-created' event to Kafka for Payment Service
    try {
      await producer.send({
        topic: 'booking-created',
        messages: [
          {
            key: savedBooking._id.toString(),
            value: JSON.stringify({
              bookingId: savedBooking._id,
              userId: savedBooking.userId,
              vehicleId: savedBooking.vehicleId,
              totalPrice: savedBooking.totalPrice,
              startDate: savedBooking.startDate,
              endDate: savedBooking.endDate
            })
          }
        ]
      });
      console.log(`[Kafka] Published booking-created for ${savedBooking._id}`);
    } catch (kafkaErr) {
      console.error('[Kafka] Failed to publish booking-created:', kafkaErr.message);
    }

    res.status(201).json({ success: true, data: savedBooking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Get bookings list (filtered by user or vehicle)
bookingRouter.get('/', verifyToken, async (req, res) => {
  try {
    const { userId, vehicleId, status } = req.query;
    let query = {};
    
    // Non-admin users can only view their own bookings
    if (req.user && req.user.role === 'Customer') {
      query.userId = req.user.id;
    } else if (userId) {
      query.userId = userId;
    }

    if (vehicleId) query.vehicleId = vehicleId;
    if (status) query.status = status;

    const bookings = await Booking.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: bookings.length, data: bookings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 3. Get single booking by ID (used by Payment Service & Checkout)
bookingRouter.get('/:id', verifyToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    // Customer can only view their own booking
    if (req.user && req.user.role === 'Customer' && String(booking.userId) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Access denied: not your booking.' });
    }

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 4. Update booking status (Temporary Booking, Booked, Ongoing, Completed, Cancelled, Rejected)
bookingRouter.patch('/:id/status', verifyToken, async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    const allowedStatuses = ['Temporary Booking', 'Booked', 'Pending', 'Confirmed', 'Ongoing', 'Completed', 'Cancelled', 'Rejected'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${allowedStatuses.join(', ')}`
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    const updateFields = { status };
    if (status === 'Rejected' && rejectionReason !== undefined) {
      updateFields.rejectionReason = String(rejectionReason).trim();
    }

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    );

    if (!updatedBooking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const vehicleSync = mapBookingStatusToVehicle(status);
    if (vehicleSync) {
      await syncCatalogVehicle(updatedBooking.vehicleId, vehicleSync);
    }

    // Publish 'booking-completed' event to Kafka so Fleet Service can schedule maintenance
    if (status === 'Completed') {
      try {
        await producer.send({
          topic: 'booking-completed',
          messages: [
            {
              key: updatedBooking._id.toString(),
              value: JSON.stringify({
                bookingId: updatedBooking._id,
                vehicleId: updatedBooking.vehicleId,
                userId: updatedBooking.userId
              })
            }
          ]
        });
        console.log(`[Kafka] Published booking-completed for vehicle ${updatedBooking.vehicleId}`);
      } catch (kafkaErr) {
        console.error('[Kafka] Failed to publish booking-completed:', kafkaErr.message);
      }
    }

    res.status(200).json({ success: true, data: updatedBooking });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 5. Cancel booking (Customer or Admin)
bookingRouter.delete('/:id', verifyToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (req.user && req.user.role === 'Customer' && String(booking.userId) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Access denied: not your booking.' });
    }

    booking.status = 'Cancelled';
    await booking.save();

    await syncCatalogVehicle(booking.vehicleId, { status: 'Available', isAvailable: true });

    res.status(200).json({ success: true, message: 'Booking has been cancelled.', data: booking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 6. Vehicle Handover / Pickup (auto-filled editable details + pickup mileage + issue pickup bill)
bookingRouter.post('/:id/handover', verifyToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (!['Booked', 'Confirmed', 'Temporary Booking', 'Pending'].includes(booking.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot process handover when booking status is ${booking.status}.`,
      });
    }

    const {
      customerName = '',
      customerPhone = '',
      customerEmail = '',
      licenseNumber = '',
      pickupLocation,
      driverRequired,
      notes,
      pickupMileage,
      totalPrice,
    } = req.body;

    if (pickupMileage === undefined || pickupMileage === '' || Number.isNaN(Number(pickupMileage)) || Number(pickupMileage) < 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid pickup mileage (>= 0).' });
    }

    const mileageNum = Number(pickupMileage);
    booking.handoverDetails = {
      customerName: String(customerName).trim(),
      customerPhone: String(customerPhone).trim(),
      customerEmail: String(customerEmail).trim(),
      licenseNumber: String(licenseNumber).trim(),
      pickupLocation: pickupLocation !== undefined ? String(pickupLocation).trim() : booking.pickupLocation,
      notes: notes !== undefined ? String(notes).trim() : booking.notes,
    };

    if (pickupLocation !== undefined) booking.pickupLocation = String(pickupLocation).trim();
    if (typeof driverRequired === 'boolean') booking.driverRequired = driverRequired;
    if (notes !== undefined) booking.notes = String(notes).trim();
    if (totalPrice !== undefined && !Number.isNaN(Number(totalPrice)) && Number(totalPrice) >= 0) {
      booking.totalPrice = Number(totalPrice);
    }

    booking.pickupMileage = mileageNum;
    booking.handoverAt = new Date();
    booking.pickupBillNumber = booking.pickupBillNumber || generateBillNumber('PKP');
    booking.status = 'Ongoing';

    const updatedBooking = await booking.save();

    await syncCatalogVehicle(booking.vehicleId, {
      status: 'Rented',
      isAvailable: false,
      mileage: mileageNum,
    });

    await syncFleetBestEffort(
      `/vehicles/${booking.vehicleId}/status`,
      'PATCH',
      { status: 'Rented', reason: `Handed over for booking ${booking._id} at ${mileageNum} km` },
      req.headers.authorization
    );

    res.status(200).json({
      success: true,
      message: 'Vehicle handover recorded and pickup bill issued.',
      data: updatedBooking,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 7. Vehicle Return & Final Settlement (return mileage + additional charges + final bill)
bookingRouter.post('/:id/return', verifyToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.status !== 'Ongoing') {
      return res.status(409).json({
        success: false,
        message: `Only Ongoing bookings can be returned (current status: ${booking.status}).`,
      });
    }

    const {
      returnMileage,
      returnCondition = 'Good',
      additionalCharges = [],
      returnNotes = '',
      nextVehicleStatus,
    } = req.body;

    if (returnMileage === undefined || returnMileage === '' || Number.isNaN(Number(returnMileage)) || Number(returnMileage) < 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid return mileage.' });
    }

    const returnMileageNum = Number(returnMileage);
    const startMileage = Number(booking.pickupMileage ?? 0);
    if (booking.pickupMileage !== null && booking.pickupMileage !== undefined && returnMileageNum < startMileage) {
      return res.status(400).json({
        success: false,
        message: `Return mileage (${returnMileageNum} km) cannot be lower than pickup mileage (${startMileage} km).`,
      });
    }

    const normalizedCharges = Array.isArray(additionalCharges)
      ? additionalCharges
          .filter((item) => item && String(item.description || '').trim() && Number(item.amount) > 0)
          .map((item) => ({
            description: String(item.description).trim(),
            amount: Math.round(Number(item.amount) * 100) / 100,
          }))
      : [];

    const additionalTotal = normalizedCharges.reduce((sum, c) => sum + c.amount, 0);
    const distanceDriven = booking.pickupMileage !== null && booking.pickupMileage !== undefined
      ? Math.max(0, returnMileageNum - startMileage)
      : 0;

    booking.returnMileage = returnMileageNum;
    booking.distanceDriven = distanceDriven;
    booking.returnCondition = String(returnCondition || 'Good');
    booking.additionalCharges = normalizedCharges;
    booking.additionalChargesTotal = Math.round(additionalTotal * 100) / 100;
    booking.finalTotalPrice = Math.round((Number(booking.totalPrice || 0) + additionalTotal) * 100) / 100;
    booking.returnNotes = String(returnNotes || '').trim();
    booking.returnedAt = new Date();
    booking.finalBillNumber = booking.finalBillNumber || generateBillNumber('INV');
    booking.status = 'Completed';

    const updatedBooking = await booking.save();

    const needsMaintenance =
      nextVehicleStatus === 'Under Maintenance' || ['Poor', 'Damaged'].includes(booking.returnCondition);
    const catalogStatus = needsMaintenance ? 'Under Maintenance' : 'Available';

    await syncCatalogVehicle(booking.vehicleId, {
      status: catalogStatus,
      isAvailable: catalogStatus === 'Available',
      mileage: returnMileageNum,
    });

    await syncFleetBestEffort(
      `/vehicles/${booking.vehicleId}/return`,
      'POST',
      {
        bookingId: String(booking._id),
        returnDate: new Date().toISOString().slice(0, 10),
        condition: booking.returnCondition,
        mileage: returnMileageNum,
        needsMaintenance,
        ...(booking.returnNotes ? { damageNotes: booking.returnNotes } : {}),
      },
      req.headers.authorization
    );

    try {
      await producer.send({
        topic: 'booking-completed',
        messages: [
          {
            key: updatedBooking._id.toString(),
            value: JSON.stringify({
              bookingId: updatedBooking._id,
              vehicleId: updatedBooking.vehicleId,
              userId: updatedBooking.userId,
            }),
          },
        ],
      });
    } catch (kafkaErr) {
      console.error('[Kafka] Failed to publish booking-completed:', kafkaErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Vehicle return completed and final bill issued.',
      data: updatedBooking,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default bookingRouter;
