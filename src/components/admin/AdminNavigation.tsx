import React from 'react';
import { MapPin, Trash2, Building2, Users, PieChart, Home, TrendingUp, Briefcase } from 'lucide-react';

type AdminTabType = 'dashboard' | 'place-signs' | 'remove-signs' | 'sold-signs' | 'employees' | 'company-overview' | 'income' | 'user-management';

interface AdminNavigationProps {
  activeTab: AdminTabType;
  onTabChange: (tab: AdminTabType) => void;
}

function AdminNavigation({ activeTab, onTabChange }: AdminNavigationProps) {
  return (
    <div className="w-full h-full">
      <nav className="p-6 space-y-3">
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => onTabChange('dashboard')}
        >
          <Home size={18} className="mr-3" />
          <span>Dashboard</span>
        </button>
        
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
          <span>Verkochte Borden</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'employees' ? 'active' : ''}`}
          onClick={() => onTabChange('employees')}
        >
          <Briefcase size={18} className="mr-3" />
          <span>Werknemers / Taakverdeling</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'company-overview' ? 'active' : ''}`}
          onClick={() => onTabChange('company-overview')}
        >
          <Building2 size={18} className="mr-3" />
          <span>Bedrijfsoverzicht</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'income' ? 'active' : ''}`}
          onClick={() => onTabChange('income')}
        >
          <PieChart size={18} className="mr-3" />
          <span>Inkomsten</span>
        </button>
        
        <button
          className={`w-full nav-link flex items-center justify-start ${activeTab === 'user-management' ? 'active' : ''}`}
          onClick={() => onTabChange('user-management')}
        >
          <Users size={18} className="mr-3" />
          <span>Gebruikersbeheer</span>
        </button>
      </nav>
    </div>
  );
}

export default AdminNavigation;