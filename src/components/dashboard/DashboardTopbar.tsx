import { Check, Compass, Save } from 'lucide-react';
import type { DashboardTab } from './DashboardSidebar';

interface DashboardTopbarProps {
  activeTab: DashboardTab;
  settingsSaved: boolean;
  onSaveSettings: () => void;
  onEditWithAi: () => void;
}

export function DashboardTopbar({
  activeTab,
  settingsSaved,
  onSaveSettings,
  onEditWithAi,
}: DashboardTopbarProps) {
  const pageTitle = activeTab === 'prep' ? 'Prep' : 'Settings';

  return (
    <header className="shrink-0 h-14 border-b border-[#a7b785]/18 bg-[#060d1c]/90 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center min-w-0">
        {activeTab === 'home' ? (
          <span className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-slate-100 truncate">
            <Compass className="h-4 w-4 shrink-0 text-[#cad6a4]" aria-hidden="true" />
            <span>Your Learning Path</span>
          </span>
        ) : (
          <span className="text-sm font-bold tracking-tight text-slate-100 truncate">
            {pageTitle}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {activeTab === 'settings' ? (
          <button
            type="button"
            onClick={onSaveSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] text-[#08100a] text-xs font-bold transition shadow-md shadow-[#8d9e6e]/25 cursor-pointer"
          >
            {settingsSaved ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Profile</span>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={onEditWithAi}
            className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] text-[#08100a] text-xs font-bold transition shadow-md shadow-[#8d9e6e]/25 cursor-pointer"
          >
            <span>Edit with AI</span>
          </button>
        )}
      </div>
    </header>
  );
}
