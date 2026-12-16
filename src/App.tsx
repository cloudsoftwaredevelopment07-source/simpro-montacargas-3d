import { useEffect } from 'react';
import { TopNav } from './components/layout/TopNav';
import { DashboardView } from './components/dashboard/DashboardView';
import { ClassroomView } from './components/classroom/ClassroomView';
import { SimulatorView } from './components/simulator/SimulatorView';
import { CertificationCenter } from './components/certification/CertificationCenter';
import { usePlatformStore } from './store/usePlatformStore';

export default function App() {
  const activeView = usePlatformStore((s) => s.activeView);
  const hydrateProgress = usePlatformStore((s) => s.hydrateProgress);

  useEffect(() => {
    hydrateProgress();
  }, [hydrateProgress]);

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopNav />
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {activeView === 'dashboard' && <DashboardView />}
        {activeView === 'classroom' && <ClassroomView />}
        {activeView === 'simulator' && <SimulatorView />}
        {activeView === 'certification' && <CertificationCenter />}
      </div>
    </div>
  );
}
