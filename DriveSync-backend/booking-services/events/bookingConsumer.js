import { consumer } from '../config/kafka.js';
import Booking from '../models/Booking.js';

export const startBookingConsumer = async () => {
  await consumer.subscribe({ topic: 'payment-completed', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      const data = JSON.parse(message.value.toString());

      if (topic === 'payment-completed') {
        const updated = await Booking.findOneAndUpdate(
          { _id: data.bookingId, status: 'Pending' },
          { status: 'Booked' },
          { new: true }
        );
        if (updated) {
          console.log(`[Kafka] Legacy Pending booking ${data.bookingId} moved to Booked!`);
        }
      }
    },
  });
};