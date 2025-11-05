import React from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { useSigns } from '../../context/SignsContext';
import SignMap from '../common/SignMap';
import { MapPin, Package, TrendingUp, Clock } from 'lucide-react';
import { getUserAvailableBoards, calculateBoardsInUse, getUserExclusiveAllocation, useInventoryRefresh } from '../../utils/inventoryManager';

// Belgium bounds
const belgiumBounds = [[49.5, 2.5], [51.5, 6.4]] as L.LatLngBoundsExpression;
const defaultCenter = [50.8503, 4.3517] as [number, number]; // Brussels

function UserDashboardTab() {
  const { signs, getAllSignsIncludingHidden } = useSigns();
  const [inventoryData, setInventoryData] = React.useState({
    availableBoards: 0,
    boardsInUse: 0,
    hasExclusiveAccess: false
  });
  const [isLoadingInventory, setIsLoadingInventory] = React.useState(true);
  
  // Get current user info
  const getCurrentUser = () => {
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
      const user = JSON.parse(currentUser);
      console.log('👤 Current user in UserDashboardTab:', user);
      return user;
    }
    return null;
  };

  const currentUser = getCurrentUser();
  
  // Calculate statistics
  const allUserSigns = getAllSignsIncludingHidden();
  console.log(`📊 User dashboard - total signs for user: ${allUserSigns.length}`);
  const activeSigns = allUserSigns.filter(sign => sign.status === 'placed');
  const pendingSigns = allUserSigns.filter(sign => sign.status === 'pending' || sign.status === 'confirmed');
  const soldSigns = allUserSigns.filter(sign => sign.soldStatus === 'placed');
  
  // Inventory calculations
  React.useEffect(() => {
    const loadInventoryData = async () => {
      if (!currentUser) {
        setIsLoadingInventory(false);
        return;
      }
      
      try {
        console.log('🔄 Loading inventory data for user dashboard...');
        const availableBoards = getUserAvailableBoards(currentUser.id);
        const boardsInUse = calculateBoardsInUse(currentUser.id);
        const exclusiveAllocation = getUserExclusiveAllocation(currentUser.id);
        
        console.log(`📊 Inventory data: ${boardsInUse}/${availableBoards} boards in use`);
        
        setInventoryData({
          availableBoards,
          boardsInUse,
          hasExclusiveAccess: exclusiveAllocation > 0
        });
      } catch (error) {
        console.error('Error loading inventory data:', error);
      } finally {
        setIsLoadingInventory(false);
      }
    };
    
    loadInventoryData();
  }, [currentUser?.id, allUserSigns.length]);
  
  // Listen for inventory updates and refresh data
  useInventoryRefresh(() => {
    console.log('🔄 Inventory refresh triggered in user dashboard');
    if (currentUser) {
      setIsLoadingInventory(true);
      try {
        const availableBoards = getUserAvailableBoards(currentUser.id);
        const boardsInUse = calculateBoardsInUse(currentUser.id);
        const exclusiveAllocation = getUserExclusiveAllocation(currentUser.id);
        
        console.log(`📊 Refreshed inventory data: ${boardsInUse}/${availableBoards} boards in use`);
        
        setInventoryData({
          availableBoards,
          boardsInUse,
          hasExclusiveAccess: exclusiveAllocation > 0
        });
      } catch (error) {
        console.error('Error refreshing inventory data:', error);
      } finally {
        setIsLoadingInventory(false);
      }
    }
  });
  
  const remainingBoards = inventoryData.availableBoards - inventoryData.boardsInUse;

  return (
    <div className="p-6">
      <div className="mb-8">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent mb-2">
          Dashboard
        </h2>
        <p className="text-gray-600 font-medium">Welkom terug! Hier is uw overzicht.</p>
      </div>
      
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="stat-card">
          <div className="flex items-center">
            <div className="stat-icon blue">
              <MapPin size={24} className="text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Actieve Borden</p>
              <p className="text-3xl font-bold text-gray-900">{activeSigns.length}</p>
            </div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="flex items-center">
            <div className="stat-icon purple">
              <Clock size={24} className="text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">In Behandeling</p>
              <p className="text-3xl font-bold text-gray-900">{pendingSigns.length}</p>
            </div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="flex items-center">
            <div className="stat-icon green">
              <TrendingUp size={24} className="text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Verkocht</p>
              <p className="text-3xl font-bold text-gray-900">{soldSigns.length}</p>
            </div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="flex items-center">
            <div className="stat-icon orange">
              <Package size={24} className="text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Beschikbare Borden</p>
              {isLoadingInventory ? (
                <div className="loading-spinner"></div>
              ) : (
                <>
                  <p className="text-3xl font-bold text-gray-900">{remainingBoards}</p>
                  <p className="text-xs text-gray-500">
                    {inventoryData.boardsInUse} van {inventoryData.availableBoards} in gebruik
                    {inventoryData.hasExclusiveAccess ? ' (exclusief)' : ' (gedeelde pool)'}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Central Map */}
      <div className="premium-card">
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-xl font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent">
            Overzichtskaart
          </h3>
          <p className="text-sm text-gray-500">Alle uw borden op één kaart</p>
        </div>
        
        <div className="p-4">
          <div className="h-[500px] w-full rounded-xl overflow-hidden border border-gray-200/50 shadow-lg">
            <MapContainer 
              center={defaultCenter} 
              zoom={8} 
              style={{ height: '100%', width: '100%', display: 'block' }}
              zoomControl={true}
              scrollWheelZoom={true}
              maxBounds={belgiumBounds}
            >
              <TileLayer
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              <SignMap signs={signs} showPreview={true} />
            </MapContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserDashboardTab;