import {
  ArrowLeft,
  BrainCircuit,
  Home,
  RotateCcw,
  Settings as SettingsIcon,
} from 'lucide-react';
import { OliveBoatIcon } from '../icons/OliveBoatIcon';

export type DashboardTab = 'home' | 'prep' | 'settings';

const NAV_ITEMS: ReadonlyArray<{
  id: DashboardTab;
  label: string;
  path: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Dashboard', path: '/dashboard', icon: Home },
  { id: 'prep', label: 'Prep', path: '/dashboard/prep', icon: BrainCircuit },
  { id: 'settings', label: 'Settings', path: '/dashboard/settings', icon: SettingsIcon },
];

interface DashboardSidebarProps {
  activeTab: DashboardTab;
  onNavigate: (path: string) => void;
  onResetWorkspace: () => void;
}

export function DashboardSidebar({
  activeTab,
  onNavigate,
  onResetWorkspace,
}: DashboardSidebarProps) {
  return (
    <aside className="w-16 sm:w-56 shrink-0 border-r border-[#a7b785]/18 bg-[#070f1f]/95 flex flex-col justify-between py-4 px-2 sm:px-3">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="w-full flex items-center justify-center sm:justify-start gap-2.5 px-2 py-1.5 rounded-xl hover:bg-white/5 transition cursor-pointer"
        >
          <OliveBoatIcon className="w-7 h-7 shrink-0" />
          <span className="hidden sm:inline font-serif text-lg font-bold tracking-tight bg-linear-to-b from-[#f6f9fe] via-[#cfd9ea] to-[#cad6a4] bg-clip-text text-transparent">
            BridgeSkill
          </span>
        </button>

        <nav aria-label="Dashboard Navigation" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`w-full flex items-center justify-center sm:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#a7b785]/20 text-[#eef4de] border border-[#cad6a4]/45 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#cad6a4]' : ''}`} />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={onResetWorkspace}
          title="Reset workspace roadmaps and restart onboarding"
          className="w-full flex items-center justify-center sm:justify-start gap-2.5 px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-950/25 hover:border-rose-400/70 hover:bg-rose-950/55 text-xs font-semibold text-rose-200 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="w-full flex items-center justify-center sm:justify-start gap-2.5 px-3 py-2 rounded-xl border border-white/10 hover:border-[#cad6a4]/40 text-xs font-medium text-slate-400 hover:text-[#eef4de] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Back to Home</span>
        </button>
      </div>
    </aside>
  );
}
