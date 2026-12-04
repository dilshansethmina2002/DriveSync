import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import apiClient from '../api/apiClient';
import { getUser, isSessionExpired } from '../utils/auth';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 26 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function PopularPackagesSection() {
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/catalog/packages')
      .then((res) => {
        const list = res.data?.data || [];
        // Keep featured ("Most Popular") card in the center of the top 3
        const featured = list.find((p) => p.featured);
        const others = list.filter((p) => p._id !== featured?._id);
        const arranged = featured
          ? [others[0], featured, others[1]].filter(Boolean)
          : list.slice(0, 3);
        setPackages(arranged);
      })
      .catch(() => setPackages([]))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectPackage = (pkg) => {
    const user = getUser();
    if (!user || isSessionExpired()) {
      toast('Please sign in to book this package', {
        icon: '📦',
        style: { background: '#0A1F44', color: '#fff' },
      });
      navigate('/login');
      return;
    }
    toast.success(`Selected "${pkg.name}" — choose a vehicle to apply this package!`);
    navigate('/vehicles', { state: { selectedPackageId: pkg._id } });
  };

  return (
    <section
      id="packages"
      className="relative overflow-hidden bg-gradient-to-b from-[#EFF6FF] via-[#E6F2FF]/75 to-[#F8FAFC]"
    >
      {/* Subtle Light Blue / Cyan Ambient Glows */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#00B4D8]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-sky-300/20 blur-3xl" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-[#00B4D8]">
              TAILORED PLANS
            </span>
            <h2 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0A1F44]">
              Popular Rental Packages
            </h2>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-500">
              Flexible, all-inclusive rental packages designed for weekend trips, business travel, and airport transfers.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/packages')}
            className="group inline-flex items-center gap-2 text-sm font-bold text-[#0A1F44] hover:text-[#00B4D8] transition-colors cursor-pointer self-start sm:self-auto"
          >
            Explore All Packages
            <ArrowRight className="h-4 w-4 text-[#00B4D8] transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </motion.div>

        {/* 3-Column Pricing Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-12">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 rounded-3xl bg-white/80 border border-slate-100 animate-pulse p-8 space-y-4"
              >
                <div className="h-5 w-24 rounded-full bg-slate-200/70" />
                <div className="h-7 w-2/3 rounded bg-slate-200/70" />
                <div className="h-9 w-1/2 rounded bg-slate-200/70" />
              </div>
            ))}
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center mt-12"
          >
            {packages.map((pkg) => {
              const features =
                pkg.perks?.length > 0
                  ? pkg.perks
                  : [pkg.includedMileage || 'Flexible mileage', '24/7 Support'];

              return pkg.featured ? (
                /* Highlighted Center Card (Deep Navy) */
                <motion.div
                  key={pkg._id}
                  variants={cardVariants}
                  className="bg-gradient-to-br from-[#06132B] via-[#0A1F44] to-[#0D2B5E] text-white rounded-3xl p-8 sm:p-10 border-2 border-[#00E5FF]/50 shadow-[0_20px_50px_rgba(10,31,68,0.25)] relative lg:scale-105 overflow-hidden"
                >
                  <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#00E5FF]/20 blur-3xl" />

                  <span className="absolute top-6 right-6 rounded-full bg-gradient-to-r from-[#00B4D8] to-[#00E5FF] px-3 py-1 text-xs font-bold text-[#0A1F44] shadow-sm">
                    Most Popular
                  </span>

                  <div className="relative z-10">
                    <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#00E5FF]">
                      {pkg.tag || pkg.category}
                    </span>

                    <h3 className="mt-4 text-2xl font-extrabold text-white">{pkg.name}</h3>

                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                        LKR {Number(pkg.price || 0).toLocaleString()}
                      </span>
                      <span className="text-sm text-slate-300">{pkg.unit || ''}</span>
                    </div>

                    <ul className="mt-6 space-y-3 text-sm text-slate-200">
                      {features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <CheckCircle2 className="h-4 w-4 text-[#00E5FF] shrink-0 mt-0.5 drop-shadow-[0_0_6px_rgba(0,229,255,0.6)]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      onClick={() => handleSelectPackage(pkg)}
                      className="mt-8 w-full rounded-xl bg-gradient-to-r from-[#00B4D8] to-[#00E5FF] py-3.5 text-sm font-bold text-[#0A1F44] shadow-[0_0_20px_rgba(0,229,255,0.35)] transition-transform duration-200 hover:scale-[1.02] cursor-pointer"
                    >
                      Select Package
                    </button>
                  </div>
                </motion.div>
              ) : (
                /* Standard White Card */
                <motion.div
                  key={pkg._id}
                  variants={cardVariants}
                  className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-[0_10px_30px_rgba(10,31,68,0.05)] hover:-translate-y-2 transition-all duration-300"
                >
                  <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#0A1F44]">
                    {pkg.tag || pkg.category}
                  </span>

                  <h3 className="mt-4 text-xl font-extrabold text-[#0A1F44]">{pkg.name}</h3>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold tracking-tight text-[#0A1F44]">
                      LKR {Number(pkg.price || 0).toLocaleString()}
                    </span>
                    <span className="text-sm text-slate-400">{pkg.unit || ''}</span>
                  </div>

                  <ul className="mt-6 space-y-3 text-sm text-slate-600">
                    {features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#00B4D8] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleSelectPackage(pkg)}
                    className="mt-8 w-full rounded-xl border border-[#0A1F44]/20 bg-slate-50 py-3.5 text-sm font-bold text-[#0A1F44] transition-all duration-200 hover:bg-[#0A1F44] hover:text-white hover:border-[#0A1F44] cursor-pointer"
                  >
                    Select Package
                  </button>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>
    </section>
  );
}
