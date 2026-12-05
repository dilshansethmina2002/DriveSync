import 'dotenv/config';
import mongoose from 'mongoose';
import Package from '../models/Package.js';

const seedPackages = [
  {
    name: 'Weekend Getaway',
    category: 'Weekend',
    tag: 'Self-Drive',
    price: 29500,
    unit: '/ 2 days',
    discountPercent: 15,
    includedMileage: '400 km included',
    description: 'Perfect for quick coastal or hill-country escapes from Friday evening to Sunday night.',
    featured: false,
    isActive: true,
    perks: [
      '400 km mileage included',
      'Choice of Sedan or Compact SUV',
      'Full comprehensive insurance',
      '24/7 roadside assistance',
    ],
  },
  {
    name: 'Executive Weekly',
    category: 'Weekly',
    tag: 'Self-Drive / Chauffeur',
    price: 85000,
    unit: '/ week',
    discountPercent: 20,
    includedMileage: '1,200 km included',
    description: 'Our best-selling all-inclusive weekly plan for executives, families, and island tours.',
    featured: true,
    isActive: true,
    perks: [
      '1,200 km mileage included',
      'Luxury Sedan or Executive SUV',
      'Free doorstep delivery & pickup',
      'Zero security deposit for verified users',
      'Priority 24/7 concierge support',
    ],
  },
  {
    name: 'BIA Airport Transfer',
    category: 'Airport Transfer',
    tag: 'With Chauffeur',
    price: 12000,
    unit: '/ trip',
    discountPercent: 0,
    includedMileage: 'Point-to-point',
    description: 'Stress-free airport pickups and drops with real-time flight tracking and luggage help.',
    featured: false,
    isActive: true,
    perks: [
      'BIA Airport to Colombo / Negombo',
      'Professional English-speaking driver',
      '60-min complimentary wait time',
      'Complimentary Wi-Fi & bottled water',
    ],
  },
  {
    name: 'Monthly Corporate',
    category: 'Monthly',
    tag: 'Long-Term',
    price: 265000,
    unit: '/ month',
    discountPercent: 25,
    includedMileage: '3,500 km included',
    description: 'Cost-effective monthly mobility for corporate teams, expats, and long-term projects.',
    featured: false,
    isActive: true,
    perks: [
      '3,500 km monthly allowance',
      'Scheduled maintenance & service included',
      'Instant replacement vehicle guarantee',
      'Consolidated monthly LKR invoicing',
    ],
  },
  {
    name: 'Royal Wedding VIP',
    category: 'Wedding',
    tag: 'Chauffeur & Decor',
    price: 45000,
    unit: '/ event',
    discountPercent: 0,
    includedMileage: '8 hours / 100 km',
    description: 'Make a grand entrance with our flagship Mercedes-Benz, BMW, or Range Rover fleet.',
    featured: false,
    isActive: true,
    perks: [
      'Complimentary floral ribbon decor',
      'Uniformed VIP chauffeur',
      'Flexible 8-hour ceremony window',
      'Red-carpet photography standby',
    ],
  },
  {
    name: 'City Day Explorer',
    category: 'Daily',
    tag: 'Self-Drive',
    price: 14500,
    unit: '/ day',
    discountPercent: 0,
    includedMileage: '150 km included',
    description: 'Ideal for business meetings, city errands, or single-day trips around town.',
    featured: false,
    isActive: true,
    perks: [
      '150 km daily mileage included',
      'Fuel-efficient Hybrid & Sedan options',
      'Full A/C & sanitized interior',
      'Instant digital confirmation',
    ],
  },
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  for (const p of seedPackages) {
    const exists = await Package.findOne({ name: p.name });
    if (!exists) {
      await Package.create(p);
      console.log('Seeded package:', p.name);
    }
  }

  const total = await Package.countDocuments();
  console.log('Total Catalog DB packages:', total);
  process.exit(0);
}

run();
