import React, { useState } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { useAuth } from '../../context/AuthContext';
import { useSigns } from '../../context/SignsContext';
import SignMap from '../common/SignMap';
import ImageViewerModal from '../common/ImageViewerModal';
import EmployeeNavigation from './EmployeeNavigation';
import EmployeePlaceSignsTab from './EmployeePlaceSignsTab';
import EmployeeRemoveSignsTab from './EmployeeRemoveSignsTab';
import EmployeeSoldSignsTab from './EmployeeSoldSignsTab';
import EmployeeBatteryReplacementTab from './EmployeeBatteryReplacementTab';
import { getEmployeeWorkAssignment } from '../../utils/workDistribution';
import { LogOut, Menu, X } from 'lucide-react';
import { getSessionInfo } from '../../utils/sessionManager';

// Belgium bounds
const belgiumBounds = [[49.5, 2.5], [51.5, 6.4]] as L.LatLngBoundsExpression;
const defaultCenter = [50.8503, 4.3517] as [number, number]; // Brussels

type EmployeeTabType = 'place-signs' | 'remove-signs' | 'sold-signs' | 'battery-replacement';

function EmployeeDashboard() {
  const { logout } = useAuth();
  const { signs, getAllSigns, updateSign, allSigns } = useSigns();
  const [activeTab, setActiveTab] = useState<EmployeeTabType>('place-signs');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sessionInfo, setSessionInfo] = useState<any>(null);
  const [imageViewerState, setImageViewerState] = useState({
    isOpen: false,
    images: [] as string[],
    currentIndex: 0,
    title: '',
    description: ''
  });

  // Get current user info
  const getCurrentUser = () => {
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
      try {
        const user = JSON.parse(currentUser);
        // Validate that user has required properties
        if (user && (user.id || user.userId) && user.username) {
          // Normalize the id field - use userId if id is missing
          if (!user.id && user.userId) {
            user.id = user.userId;
          }
          return user;
        }
      } catch (error) {
        console.error('Error parsing currentUser:', error);
      }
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
  
  // Get work assignment for map display
  const workAssignment = currentUser ? getEmployeeWorkAssignment(currentUser.id, allSigns) : null;
  const allAssignedSigns = workAssignment ? [
    ...workAssignment.placementSigns,
    ...workAssignment.removalSigns,
    ...workAssignment.soldSigns,
    ...workAssignment.batteryReplacementSigns
  ] : [];

  const toggleSidebar = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  const closeImageViewer = () => {
    setImageViewerState(prev => ({ ...prev, isOpen: false }));
  };
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-yellow-50">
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
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center mr-3 shadow-lg">
                <span className="text-white font-bold text-sm">👷</span>
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-gray-800 to-orange-600 bg-clip-text text-transparent">
                  Bordbeheer Systeem
                </h1>
                <p className="text-sm text-orange-600 font-medium -mt-1">
                  Werknemer Dashboard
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
                <div className="mx-4 px-4 py-2 bg-gradient-to-r from-orange-50 to-yellow-50 rounded-xl border border-orange-200/50">
                  <div className="text-sm font-semibold text-orange-700">{currentUser.companyName}</div>
                  <div className="text-xs text-orange-600">{currentUser.username}</div>
                </div>
              </>
            )}
          </div>
          <button
            onClick={logout}
            className="flex items-center text-gray-600 hover:text-orange-600 transition-all duration-300 px-4 py-2 rounded-xl hover:bg-orange-50"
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
        
        {/* Sidebar with Navigation */}
        <div className={`sidebar glass-card-light ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <EmployeeNavigation activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        {/* Left Panel - Map */}
        <div className="w-full lg:w-1/2 p-4">
          <div className="premium-card h-full">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-bold bg-gradient-to-r from-gray-800 to-orange-600 bg-clip-text text-transparent">
                Uw Werkgebied
              </h3>
              <p className="text-sm text-gray-500">
                {workAssignment ? `${workAssignment.totalSigns} borden toegewezen` : 'Geen werk toegewezen'}
              </p>
            </div>
            
            <div className="p-4 h-[calc(100vh-250px)]">
              <div className="h-full w-full rounded-xl overflow-hidden border border-gray-200/50 shadow-lg">
                <MapContainer 
                  center={workAssignment ? [workAssignment.centerLat, workAssignment.centerLng] : defaultCenter} 
                  zoom={workAssignment ? 12 : 8} 
                  style={{ height: '100%', width: '100%', display: 'block' }}
                  zoomControl={true}
                  scrollWheelZoom={true}
                  maxBounds={belgiumBounds}
                  key="employee-dashboard-map"
                >
                  <TileLayer
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  <SignMap 
                    signs={allAssignedSigns} 
                    showPreview={true}
                  />
                </MapContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel - Content */}
        <div className="w-full lg:w-1/2 p-4">
          <div className="premium-card h-full">
            <div className="h-[calc(100vh-200px)] flex flex-col">
              <div style={{ display: activeTab === 'place-signs' ? 'block' : 'none' }}>
                <EmployeePlaceSignsTab />
              </div>
              <div style={{ display: activeTab === 'remove-signs' ? 'block' : 'none' }}>
                <EmployeeRemoveSignsTab />
              </div>
              <div style={{ display: activeTab === 'sold-signs' ? 'block' : 'none' }}>
                <EmployeeSoldSignsTab />
              </div>
              <div style={{ display: activeTab === 'battery-replacement' ? 'block' : 'none' }}>
                <EmployeeBatteryReplacementTab />
              </div>
            </div>
          </div>
        </div>

        {/* Image Viewer Modal */}
        <ImageViewerModal
          isOpen={imageViewerState.isOpen}
          onClose={closeImageViewer}
          images={imageViewerState.images}
          currentIndex={imageViewerState.currentIndex}
          onIndexChange={(index) => setImageViewerState(prev => ({ ...prev, currentIndex: index }))}
          title={imageViewerState.title}
          description={imageViewerState.description}
        />
      </div>
    </div>
  );
}

export default EmployeeDashboard;