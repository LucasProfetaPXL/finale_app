import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import UserNavigation from './UserNavigation';
import UserDashboardTab from './UserDashboardTab';
import PlaceOrderTab from './PlaceOrderTab';
import RemoveSignsTab from './RemoveSignsTab';
import SoldSignsTab from './SoldSignsTab';
import ExpensesTab from './ExpensesTab';
import StatusOverviewTab from './StatusOverviewTab';
import { LogOut, Menu, X } from 'lucide-react';
import { getSessionInfo } from '../../utils/sessionManager';

type UserTabType = 'dashboard' | 'place-order' | 'remove-signs' | 'sold-signs' | 'expenses' | 'status-overview';

function UserDashboard() {
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState<UserTabType>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sessionInfo, setSessionInfo] = useState<any>(null);

  // Get current user info
  const getCurrentUser = () => {
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
      return JSON.parse(currentUser);
    }
    return null;
  };

  const currentUser = getCurrentUser();

  // Update session info periodically
  React.useEffect(() => {
    const updateSessionInfo = () => {
      const info = getSessionInfo();
      setSessionInfo(info);
    };
    
    updateSessionInfo();
    const interval = setInterval(updateSessionInfo, 60000); // Update every minute
    
    return () => clearInterval(interval);
  }, []);

  const toggleSidebar = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      {/* Header */}
      <header className="glass-card-light border-b-0 shadow-xl">
        <div className="px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center">
            <button
              onClick={toggleSidebar}
              className="mobile-menu-toggle mr-3"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center mr-3 shadow-lg">
                <span className="text-white font-bold text-sm">🏢</span>
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent">
                  Bordbeheer Systeem
                </h1>
                <p className="text-sm text-blue-600 font-medium -mt-1">
                  Klant Dashboard
                  {sessionInfo && (
                    <span className="text-xs text-gray-500 ml-2">
                      • Sessie: {sessionInfo.timeRemaining === Infinity ? '∞' : Math.ceil(sessionInfo.timeRemaining / (60 * 1000)) + 'm'}
                    </span>
                  )}
                </p>
              </div>
            </div>
            {currentUser && currentUser.companyName && (
              <>
                <div className="mx-4 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl border border-blue-200/50">
                  <span className="text-sm font-semibold text-blue-800">{currentUser.companyName}</span>
                </div>
              </>
            )}
          </div>
          <button
            onClick={logout}
            className="flex items-center text-gray-600 hover:text-blue-600 transition-all duration-300 px-4 py-2 rounded-xl hover:bg-blue-50"
          >
            <LogOut size={16} className="mr-1" />
            <span>Uitloggen</span>
          </button>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar Overlay for mobile */}
        <div 
          className={`sidebar-overlay ${mobileMenuOpen ? 'active' : ''}`}
          onClick={toggleSidebar}
        />
        
        {/* Sidebar */}
        <div className={`sidebar glass-card-light ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <UserNavigation activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        {/* Main Content */}
        <main className="main-content">
          <div className="premium-card">
            <div style={{ display: activeTab === 'dashboard' ? 'block' : 'none' }}>
              <UserDashboardTab />
            </div>
            <div style={{ display: activeTab === 'place-order' ? 'block' : 'none' }}>
              <PlaceOrderTab />
            </div>
            <div style={{ display: activeTab === 'remove-signs' ? 'block' : 'none' }}>
              <RemoveSignsTab />
            </div>
            <div style={{ display: activeTab === 'sold-signs' ? 'block' : 'none' }}>
              <SoldSignsTab />
            </div>
            <div style={{ display: activeTab === 'expenses' ? 'block' : 'none' }}>
              <ExpensesTab />
            </div>
            <div style={{ display: activeTab === 'status-overview' ? 'block' : 'none' }}>
              <StatusOverviewTab />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default UserDashboard;