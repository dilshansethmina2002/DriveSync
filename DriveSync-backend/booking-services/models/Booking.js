import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  pickupTime: { type: String, default: '09:00' },
  returnTime: { type: String, default: '18:00' },
  pickupLocation: { type: String, default: '', trim: true },
  packageId: { type: mongoose.Schema.Types.ObjectId, default: null },
  packageName: { type: String, default: '' },
  driverRequired: { type: Boolean, default: false },
  notes: { type: String, default: '' },
  totalPrice: { type: Number, required: true, min: 0 },
  status: { 
    type: String, 
    enum: ['Temporary Booking', 'Booked', 'Pending', 'Confirmed', 'Ongoing', 'Completed', 'Cancelled', 'Rejected'], 
    default: 'Temporary Booking',
    index: true
  },
  rejectionReason: { type: String, default: '' },
  // Vehicle Handover (Pickup) Details
  handoverDetails: {
    customerName: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    customerEmail: { type: String, default: '' },
    licenseNumber: { type: String, default: '' },
    pickupLocation: { type: String, default: '' },
    notes: { type: String, default: '' }
  },
  pickupMileage: { type: Number, default: null, min: 0 },
  handoverAt: { type: Date, default: null },
  pickupBillNumber: { type: String, default: '' },
  // Vehicle Return & Final Settlement Details
  returnMileage: { type: Number, default: null, min: 0 },
  distanceDriven: { type: Number, default: 0, min: 0 },
  returnCondition: { type: String, default: '' },
  additionalCharges: [
    {
      _id: false,
      description: { type: String, required: true, trim: true },
      amount: { type: Number, required: true, min: 0 }
    }
  ],
  additionalChargesTotal: { type: Number, default: 0, min: 0 },
  finalTotalPrice: { type: Number, default: null, min: 0 },
  returnNotes: { type: String, default: '' },
  returnedAt: { type: Date, default: null },
  finalBillNumber: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('Booking', bookingSchema);
