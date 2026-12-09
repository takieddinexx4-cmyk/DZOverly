import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { DZLogo } from '../brand/DZLogo';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

interface DashboardLayoutProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  description,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#070709] text-zinc-100 flex relative">
      {/* Persistent DZ Watermark */}
      <DZLogo variant="watermark" />

      {/* Sidebar */}
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <TopBar onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#1F1F26] pb-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white break-words">{title}</h1>
                {description && <p className="text-xs sm:text-sm text-zinc-400 mt-1 leading-relaxed">{description}</p>}
              </div>
            </div>

            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};
