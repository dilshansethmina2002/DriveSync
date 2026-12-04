const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || 'http://localhost:5002/api/catalog';
const SERVICE_API_KEY = process.env.SERVICE_API_KEY || 'change_me_internal_service_key';

const mapFleetStatusToCatalog = (status) => {
  if (status === 'Inactive') return 'Under Maintenance';
  if (['Available', 'Rented', 'Under Maintenance'].includes(status)) return status;
  return 'Under Maintenance';
};

/**
 * Best-effort REST sync from Fleet Service to Catalog Service so public vehicle
 * cards immediately reflect Under Maintenance / Available / Rented & mileage changes
 * even when running without Kafka.
 */
export const syncVehicleToCatalog = async (vehicleId, status, mileage) => {
  if (!vehicleId) return;
  const catalogStatus = mapFleetStatusToCatalog(status);
  const payload = {
    status: catalogStatus,
    isAvailable: catalogStatus === 'Available',
    ...(mileage !== undefined && mileage !== null ? { mileage: Number(mileage) } : {}),
  };

  try {
    await fetch(`${CATALOG_SERVICE_URL}/${encodeURIComponent(vehicleId)}/availability`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-service-key': SERVICE_API_KEY,
        'x-calling-service': 'fleet-service',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.warn(`[Fleet Service] Catalog REST sync warning (${vehicleId}):`, err.message);
  }
};
