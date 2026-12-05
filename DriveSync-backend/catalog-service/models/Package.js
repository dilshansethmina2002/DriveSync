import mongoose from 'mongoose';

const packageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ['Daily', 'Weekly', 'Monthly', 'Wedding', 'Airport Transfer', 'Weekend'],
    default: 'Daily'
  },
  tag: { type: String, default: 'Self-Drive', trim: true },
  price: { type: Number, required: true, min: 0 },
  unit: { type: String, default: '/ package', trim: true },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  includedMileage: { type: String, default: 'Unlimited' },
  description: { type: String, default: '' },
  perks: { type: [String], default: [] },
  featured: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true, index: true }
}, { timestamps: true });

export default mongoose.model('Package', packageSchema);
