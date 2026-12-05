import 'dotenv/config';
import mongoose from 'mongoose';
import Vehicle from '../models/Vehicle.js';

const seedVehicles = [
  {
    brand: 'Mercedes-Benz',
    model: 'E-Class',
    year: 2024,
    category: 'Luxury',
    rating: 4.9,
    dailyRate: 24500,
    isAvailable: true,
    status: 'Available',
    seats: 5,
    transmission: 'Automatic',
    fuelType: 'Hybrid',
    hasAC: true,
    location: 'Colombo',
    luggageCapacity: '3 Large Bags',
    mileageLimit: '200 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'Toyota',
    model: 'Land Cruiser Prado',
    year: 2023,
    category: 'SUV',
    rating: 4.9,
    dailyRate: 28000,
    isAvailable: true,
    status: 'Available',
    seats: 7,
    transmission: 'Automatic',
    fuelType: 'Diesel',
    hasAC: true,
    location: 'Colombo',
    luggageCapacity: '4 Large Bags',
    mileageLimit: '200 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'Honda',
    model: 'Civic Hybrid',
    year: 2024,
    category: 'Sedan',
    rating: 4.8,
    dailyRate: 14500,
    isAvailable: true,
    status: 'Available',
    seats: 5,
    transmission: 'Automatic',
    fuelType: 'Hybrid',
    hasAC: true,
    location: 'Kandy',
    luggageCapacity: '2 Large Bags',
    mileageLimit: '150 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'BMW',
    model: '5 Series M Sport',
    year: 2024,
    category: 'Luxury',
    rating: 4.9,
    dailyRate: 26000,
    isAvailable: false,
    status: 'Rented',
    seats: 5,
    transmission: 'Automatic',
    fuelType: 'Petrol',
    hasAC: true,
    location: 'Colombo',
    luggageCapacity: '3 Large Bags',
    mileageLimit: '180 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'Range Rover',
    model: 'Velar R-Dynamic',
    year: 2024,
    category: 'SUV',
    rating: 5.0,
    dailyRate: 35000,
    isAvailable: true,
    status: 'Available',
    seats: 5,
    transmission: 'Automatic',
    fuelType: 'Petrol',
    hasAC: true,
    location: 'Colombo',
    luggageCapacity: '4 Large Bags',
    mileageLimit: '200 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'Toyota',
    model: 'HiAce Commuter',
    year: 2023,
    category: 'Van',
    rating: 4.8,
    dailyRate: 19500,
    isAvailable: true,
    status: 'Available',
    seats: 12,
    transmission: 'Manual',
    fuelType: 'Diesel',
    hasAC: true,
    location: 'Airport',
    luggageCapacity: '8 Large Bags',
    mileageLimit: '250 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'Tesla',
    model: 'Model 3 Long Range',
    year: 2024,
    category: 'Sedan',
    rating: 4.9,
    dailyRate: 23000,
    isAvailable: true,
    status: 'Available',
    seats: 5,
    transmission: 'Automatic',
    fuelType: 'Electric',
    hasAC: true,
    location: 'Colombo',
    luggageCapacity: '2 Large Bags',
    mileageLimit: '250 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=1000&q=85',
  },
  {
    brand: 'Mazda',
    model: '6 SkyActiv',
    year: 2022,
    category: 'Sedan',
    rating: 4.7,
    dailyRate: 12800,
    isAvailable: true,
    status: 'Available',
    seats: 5,
    transmission: 'Manual',
    fuelType: 'Petrol',
    hasAC: true,
    location: 'Galle',
    luggageCapacity: '2 Large Bags',
    mileageLimit: '150 km / day',
    imageUrl: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=1000&q=85',
  },
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  for (const v of seedVehicles) {
    const exists = await Vehicle.findOne({ brand: v.brand, model: v.model });
    if (!exists) {
      await Vehicle.create(v);
      console.log('Seeded:', v.brand, v.model);
    }
  }

  await Vehicle.updateOne(
    { brand: 'Toyota', model: 'Prius', $or: [{ imageUrl: '' }, { imageUrl: { $exists: false } }] },
    {
      $set: {
        imageUrl: 'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=1000&q=85',
        fuelType: 'Hybrid',
        location: 'Colombo',
        category: 'Sedan',
      },
    }
  );
  await Vehicle.updateOne(
    { brand: 'Toyota', model: 'Yaris', $or: [{ imageUrl: '' }, { imageUrl: { $exists: false } }] },
    {
      $set: {
        imageUrl: 'https://images.unsplash.com/photo-1549317661-bd82c8377279?auto=format&fit=crop&w=1000&q=85',
        category: 'Hatchback',
        fuelType: 'Petrol',
        location: 'Colombo',
      },
    }
  );

  const total = await Vehicle.countDocuments();
  console.log('Total Catalog DB vehicles:', total);
  process.exit(0);
}

run();
