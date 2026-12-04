import { consumer } from '../config/kafka.js';
import Vehicle from '../models/Vehicle.js';

export const startCatalogConsumer = async () => {
  await consumer.subscribe({ topic: 'vehicle-status-updated', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      const { vehicleId, status } = JSON.parse(message.value.toString());

      if (topic === 'vehicle-status-updated') {
        const mappedStatus = status === 'Inactive' ? 'Under Maintenance' : status;
        const isAvailable = mappedStatus === 'Available';
        await Vehicle.findByIdAndUpdate(vehicleId, { isAvailable, status: mappedStatus });
        console.log(`[Kafka] Vehicle ${vehicleId} status set to: ${mappedStatus} (available: ${isAvailable})`);
      }
    },
  });
};