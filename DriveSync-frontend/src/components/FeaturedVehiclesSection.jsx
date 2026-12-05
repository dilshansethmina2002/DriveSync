import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { ArrowRight, Fuel, Settings2, Users, Wrench } from 'lucide-react';
import apiClient from '../api/apiClient';
import { getUser, isSessionExpired } from '../utils/auth';
import { getVehicleBadgeMeta } from '../utils/statusStyles';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=900&q=85';

const FILTER_TABS = ['All', 'Sedan', 'SUV', 'Luxury', 'Hybrid'];

const gridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function FeaturedVehiclesSection({ onViewDetails, onRentNow }) {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');

  const loadCatalog = () => {
    apiClient
      .get('/catalog')
      .then((res) => {
        const list = (res.data?.data || []).map((v) => ({
          ...v,
          subtitle: `${v.year || 2024} • ${v.location || 'Colombo'}`,
          transmission: v.transmission === 'Automatic' ? 'Auto' : v.transmission || 'Auto',
          imageUrl: v.imageUrl || FALLBACK_IMAGE,
        }));
        setVehicles(list);
      })
      .catch(() => {
        setVehicles([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCatalog();
    window.addEventListener('drivesync:vehicles-updated', loadCatalog);
    return () => window.removeEventListener('drivesync:vehicles-updated', loadCatalog);
  }, []);

  const filteredVehicles = (
    activeTab === 'All'
      ? vehicles
      : vehicles.filter(
          (v) =>
            String(v.category || '').toLowerCase() === activeTab.toLowerCase() ||
            (activeTab === 'Hybrid' &&
              (String(v.fuelType || '').toLowerCase() === 'hybrid' ||
                String(v.fuelType || '').toLowerCase() === 'electric'))
        )
  ).slice(0, 4);

  const handleRentClick = (vehicle) => {
    if (!vehicle.isAvailable) return;

    const user = getUser();
    if (!user || isSessionExpired()) {
      toast('Please sign in to book this vehicle', {
        icon: '🔐',
        style: { background: '#0A1F44', color: '#fff' },
      });
      navigate('/login', { state: { from: '/', vehicleId: vehicle._id } });
      return;
    }

    if (onRentNow) {
      onRentNow(vehicle);
    } else {
      navigate('/vehicles');
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#F8FAFC] via-white to-[#EFF6FF]/60">
      {/* Subtle Architectural Dot-Matrix Texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage: 'radial-gradient(#0A1F44 1.25px, transparent 1.25px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Ambient Cyan & Sky Glow Blobs */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#00E5FF]/14 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#00B4D8]/12 blur-3xl" />

      {/* Subtle Decorative Rings */}
      <div className="pointer-events-none absolute -top-32 -right-32 h-[28rem] w-[28rem] rounded-full border border-[#00B4D8]/10" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[32rem] w-[32rem] rounded-full border border-[#0A1F44]/5" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
        >
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-[#00B4D8]">
              CURATED FLEET
            </span>
            <h2 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0A1F44]">
              Featured Vehicles
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-500">
              Handpicked, well-maintained vehicles ready for your next journey.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/vehicles')}
            className="group inline-flex items-center gap-2 text-sm font-bold text-[#0A1F44] hover:text-[#00B4D8] transition-colors cursor-pointer self-start sm:self-auto"
          >
            View All Vehicles
            <ArrowRight className="h-4 w-4 text-[#00B4D8] transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </motion.div>

        {/* Quick Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2.5 mb-8">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[#0A1F44] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-[#0A1F44]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Loading Skeleton / Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-80 rounded-3xl bg-white border border-slate-100 animate-pulse p-5 space-y-4"
              >
                <div className="h-40 rounded-2xl bg-slate-100" />
                <div className="h-4 w-2/3 rounded bg-slate-100" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : (
          <motion.div
            key={activeTab}
            variants={gridVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {filteredVehicles.map((vehicle) => {
              const badge = getVehicleBadgeMeta(vehicle);
              return (
              <motion.div
                key={vehicle._id}
                variants={cardVariants}
                className="relative bg-white rounded-3xl border border-slate-100 shadow-[0_10px_30px_rgba(10,31,68,0.06)] overflow-hidden group hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(0,180,216,0.16)] hover:border-[#00B4D8]/45 transition-all duration-300 flex flex-col"
              >
                {/* Animated Ambient Background Layer */}
                <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                  <motion.div
                    animate={{
                      scale: [1, 1.18, 1],
                      opacity: [0.35, 0.65, 0.35],
                    }}
                    transition={{
                      duration: 5,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute -bottom-12 -right-12 h-40 w-40 rounded-full bg-[#00E5FF]/15 blur-2xl group-hover:bg-[#00E5FF]/30 transition-colors duration-500"
                  />
                  <div className="absolute -top-10 -left-10 h-32 w-32 rounded-full bg-[#0A1F44]/5 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-[#00E5FF]/12 to-transparent skew-x-12" />
                </div>

                {/* Image Area */}
                <div className="relative z-10 h-48 overflow-hidden bg-slate-100">
                  <img
                    src={vehicle.imageUrl}
                    alt={`${vehicle.brand} ${vehicle.model}`}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />

                  {/* Top-Left Availability Badge */}
                  {badge.available ? (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-md px-3 py-1 text-xs font-bold text-emerald-700 shadow-xs">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                      </span>
                      Available
                    </span>
                  ) : (
                    <span className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-md px-3 py-1 text-xs font-bold shadow-xs ${badge.textClass}`}>
                      {badge.isMaintenance ? (
                        <Wrench className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <span className={`h-2 w-2 rounded-full ${badge.dotClass}`} />
                      )}
                      {badge.label}
                    </span>
                  )}

                  {/* Top-Right Category Tag */}
                  <span className="absolute top-3 right-3 rounded-full bg-[#0A1F44]/80 backdrop-blur-md px-3 py-1 text-xs font-semibold text-white">
                    {vehicle.category}
                  </span>
                </div>

                {/* Card Body */}
                <div className="relative z-10 p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-[#0A1F44] truncate">
                      {vehicle.brand} {vehicle.model}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">{vehicle.subtitle}</p>

                    {/* Specs Row */}
                    <div className="mt-4 flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-[#00B4D8]" />
                        {vehicle.seats || 5} Seats
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Settings2 className="h-3.5 w-3.5 text-[#00B4D8]" />
                        {vehicle.transmission}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Fuel className="h-3.5 w-3.5 text-[#00B4D8]" />
                        {vehicle.fuelType || 'Petrol'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="border-t border-slate-100 my-4" />

                    {/* Price Row */}
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-lg font-extrabold text-[#0A1F44]">
                          LKR {Number(vehicle.dailyRate || 0).toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-400"> / day</span>
                      </div>
                      <span className={`text-[11px] font-semibold ${badge.available ? 'text-[#00B4D8]' : badge.textClass}`}>
                        {badge.available ? 'Instant Book' : badge.label}
                      </span>
                    </div>

                    {/* Action Buttons Row */}
                    <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onViewDetails && onViewDetails(vehicle)}
                        className="w-full whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 px-3 text-xs font-bold text-[#0A1F44] transition-all duration-200 hover:border-[#00B4D8] hover:bg-[#00E5FF]/10 cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={!badge.available}
                        onClick={() => handleRentClick(vehicle)}
                        className={`w-full whitespace-nowrap rounded-xl py-2.5 px-3 text-xs font-bold transition-all duration-200 ${
                          badge.available
                            ? 'bg-gradient-to-r from-[#0A1F44] to-[#0D2B5E] text-white shadow-sm hover:from-[#00B4D8] hover:to-[#00E5FF] hover:text-[#0A1F44] hover:shadow-[0_6px_18px_rgba(0,180,216,0.3)] cursor-pointer'
                            : 'bg-slate-200 text-slate-500 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        {badge.buttonLabel}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>
    </section>
  );
}
