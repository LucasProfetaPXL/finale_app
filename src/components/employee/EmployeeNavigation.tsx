import React from 'react';
import { MapPin, Trash2, TrendingUp, Battery } from 'lucide-react';

type EmployeeTabType = 'place-signs' | 'remove-signs' | 'sold-signs' | 'battery-replacement';

interface EmployeeNavigationProps {
  activeTab: EmployeeTabType;
  onTabChange: (tab: EmployeeTabType) => void;
}

function EmployeeNavigation({ activeTab, onTabChange }: EmployeeNavigationProps) {
  return (
    <div className="w-full h-full">
      <nav className="p-6 space-y-3">
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'place-signs' ? 'active' : ''}`}
          onClick={() => onTabChange('place-signs')}
        >
          <MapPin size={18} className="mr-3" />
          <span>Borden Plaatsen</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'remove-signs' ? 'active' : ''}`}
          onClick={() => onTabChange('remove-signs')}
        >
          <Trash2 size={18} className="mr-3" />
          <span>Borden Verwijderen</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'sold-signs' ? 'active' : ''}`}
          onClick={() => onTabChange('sold-signs')}
        >
          <TrendingUp size={18} className="mr-3" />
          <span>Verkocht Bordjes</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'battery-replacement' ? 'active' : ''}`}
          onClick={() => onTabChange('battery-replacement')}
        >
          <Battery size={18} className="mr-3" />
          <span>Batterij Vervangen</span>
        </button>
      </nav>
    </div>
  );
}

export default EmployeeNavigation;