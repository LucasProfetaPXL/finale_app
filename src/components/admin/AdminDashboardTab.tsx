import React, { useState } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { useSigns } from '../../context/SignsContext';
import SignMap from '../common/SignMap';
import { MapPin, Package, TrendingUp, Clock, Users, Building2, Eye, Download, Calendar, Battery, AlertTriangle } from 'lucide-react';
import { X } from 'lucide-react';
import { getInventorySummary, useInventoryRefresh } from '../../utils/inventoryManager';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { differenceInDays, addDays } from 'date-fns';
import { distributeWorkAmongEmployees } from '../../utils/workDistribution';
import ImageViewerModal from '../common/ImageViewerModal';
import toast from 'react-hot-toast';

// Belgium bounds
const belgiumBounds = [[49.5, 2.5], [51.5, 6.4]] as L.LatLngBoundsExpression;
const defaultCenter = [50.8503, 4.3517] as [number, number]; // Brussels

function AdminDashboardTab() {
  const { signs, getAllSigns, updateSign } = useSigns();
  const [selectedSign, setSelectedSign] = useState<any>(null);
  const [showRecentRequests, setShowRecentRequests] = useState(true);
  const [inventorySummary, setInventorySummary] = useState<any>(null);
  const [isLoadingInventory, setIsLoadingInventory] = useState(true);
  const [batteryWarnings, setBatteryWarnings] = useState<any[]>([]);
  const [isProcessingBattery, setIsProcessingBattery] = useState<Set<string>>(new Set());
  const [imageViewerState, setImageViewerState] = useState<{
    isOpen: boolean;
    images: string[];
    currentIndex: number;
    title: string;
    description: string;
  }>({
    isOpen: false,
    images: [],
    currentIndex: 0,
    title: '',
    description: ''
  });
  
  // Get all signs for admin view
  const allSigns = getAllSigns();
  
  // Calculate statistics
  const activeSigns = allSigns.filter(sign => sign.status === 'placed');
  const pendingSigns = allSigns.filter(sign => sign.status === 'pending');
  const confirmedSigns = allSigns.filter(sign => sign.status === 'confirmed');
  const removalRequestedSigns = allSigns.filter(sign => sign.status === 'removal-requested');
  const soldRequestedSigns = allSigns.filter(sign => sign.soldStatus === 'requested');
  const soldConfirmedSigns = allSigns.filter(sign => sign.soldStatus === 'confirmed');
  
  // Calculate average sign duration
  const calculateAverageSignDuration = () => {
    const signsWithDuration = allSigns.filter(sign => 
      sign.placedAt && (sign.removalRequestedAt || sign.status === 'removed')
    );
    
    if (signsWithDuration.length === 0) return 0;
    
    const totalDays = signsWithDuration.reduce((sum, sign) => {
      const placedDate = new Date(sign.placedAt!);
      const endDate = sign.removalRequestedAt 
        ? new Date(sign.removalRequestedAt)
        : new Date(); // For removed signs without removal request date
      
      const days = differenceInDays(endDate, placedDate) + 1; // +1 to include both days
      return sum + Math.max(0, days);
    }, 0);
    
    return Math.round(totalDays / signsWithDuration.length);
  };
  
  const averageDuration = calculateAverageSignDuration();
  
  // Get recent requests (last 10)
  const recentRequests = [...allSigns]
    .filter(sign => sign.status === 'pending' || sign.soldStatus === 'requested')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 10);
  
  // Calculate battery warnings for battery-powered signs that are placed for 10+ days
  React.useEffect(() => {
    const now = new Date();
    const warnings = allSigns.filter(sign => {
      // Only check battery-powered signs that are currently placed
      if (sign.boardType !== 'lichtbord-batterij' || sign.status !== 'placed' || !sign.placedAt) {
        return false;
      }
      
      // Skip if battery replacement is already requested
      if (sign.batteryReplacementRequested) {
        return false;
      }
      
      // Calculate days since placement or last battery replacement
      const referenceDate = sign.batteryReplacedAt ? new Date(sign.batteryReplacedAt) : new Date(sign.placedAt);
      const daysSinceReference = differenceInDays(now, referenceDate);
      
      return daysSinceReference >= 10;
    }).map(sign => {
      const referenceDate = sign.batteryReplacedAt ? new Date(sign.batteryReplacedAt) : new Date(sign.placedAt!);
      const daysSinceReference = differenceInDays(now, referenceDate);
      
      return {
        ...sign,
        daysSinceReference,
        lastBatteryChange: sign.batteryReplacedAt ? 'Vervangen' : 'Origineel'
      };
    });
    
    setBatteryWarnings(warnings);
  }, [allSigns.length]); // Only depend on length to avoid infinite loops
  
  const handleRequestBatteryReplacement = (signId: string) => {
    if (isProcessingBattery.has(signId)) return;
    
    setIsProcessingBattery(prev => new Set(prev).add(signId));
    
    // Update sign to request battery replacement
    updateSign(signId, {
      batteryReplacementRequested: true,
      batteryReplacementRequestedAt: new Date().toISOString()
    });
    
    // Distribute battery replacement work among employees
    const batteryReplacementSigns = [allSigns.find(s => s.id === signId)!];
    const confirmedSigns = allSigns.filter(sign => sign.status === 'confirmed');
    const removalSigns = allSigns.filter(sign => sign.status === 'removal-confirmed');
    const soldSigns = allSigns.filter(sign => sign.soldStatus === 'confirmed');
    
    distributeWorkAmongEmployees(confirmedSigns, removalSigns, soldSigns, batteryReplacementSigns);
    
    setTimeout(() => {
      setIsProcessingBattery(prev => {
        const newSet = new Set(prev);
        newSet.delete(signId);
        return newSet;
      });
      toast.success('Batterijvervanging toegewezen aan werknemer');
    }, 800);
  };
  
  // Load inventory summary from Supabase
  React.useEffect(() => {
    const loadInventorySummary = () => {
      try {
        setIsLoadingInventory(true);
        const summary = getInventorySummary();
        setInventorySummary(summary);
      } catch (error) {
        console.error('Error loading inventory summary:', error);
        // Set a default summary to prevent crashes
        setInventorySummary({
          totalBoards: 0,
          totalInUse: 0,
          totalAvailable: 0,
          totalExclusiveAllocations: 0,
          sharedPoolSize: 0,
          sharedPoolInUse: 0
        });
      } finally {
        setIsLoadingInventory(false);
      }
    };
    
    loadInventorySummary();
  }, [allSigns.length]); // Reload when signs change

  // Listen for inventory updates and refresh summary
  useInventoryRefresh(() => {
    setIsLoadingInventory(true);
    try {
      const summary = getInventorySummary();
      setInventorySummary(summary);
    } catch (error) {
      console.error('Error refreshing inventory summary:', error);
    } finally {
      setIsLoadingInventory(false);
    }
  });

  // Dutch date formatting function
  const formatDateInDutch = (date: Date) => {
    return formatDistanceToNow(date, { 
      addSuffix: true, 
      locale: nl 
    });
  };

  const handleSignClick = (sign: any) => {
    setSelectedSign(sign);
  };

  const handleViewProofImage = (imageUrl: string, type: 'placed' | 'removed' | 'sold', address: string) => {
    const titles = {
      placed: 'Bewijs van Plaatsing',
      removed: 'Bewijs van Ophaling',
      sold: 'Bewijs van Verkocht Bordje'
    };
    
    setImageViewerState({
      isOpen: true,
      images: [imageUrl],
      currentIndex: 0,
      title: titles[type],
      description: address
    });
  };

  const closeImageViewer = () => {
    setImageViewerState({
      isOpen: false,
      images: [],
      currentIndex: 0,
      title: '',
      description: ''
    });
  };

  const getStatusText = (status: string) => {
    switch(status) {
      case 'pending': return 'In afwachting';
      case 'confirmed': return 'Bevestigd';
      case 'placed': return 'Geplaatst';
      case 'removal-requested': return 'Verwijdering aangevraagd';
      case 'removal-confirmed': return 'Verwijderd';
      default: return status.replace('-', ' ');
    }
  };

  return (
    <div className="flex h-full">
      {/* Left Panel */}
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="flex items-center mb-6">
          <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
            <MapPin size={24} className="text-white" />
          </div>
          <div className="ml-4">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent mb-2">
              Admin Dashboard
            </h2>
            <p className="text-gray-600 font-medium">Centraal overzicht van alle activiteiten</p>
            <div className="w-20 h-1 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full mt-3"></div>
          </div>
        </div>
        
        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="stat-card">
            <div className="flex items-center">
              <div className="stat-icon green">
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
              <div className="stat-icon blue">
                <Clock size={24} className="text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Nieuwe Aanvragen</p>
                <p className="text-3xl font-bold text-gray-900">{pendingSigns.length + soldRequestedSigns.length}</p>
              </div>
            </div>
          </div>
          
          <div className="stat-card">
            <div className="flex items-center">
              <div className="stat-icon purple">
                <Calendar size={24} className="text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Gemiddelde Duur</p>
                <p className="text-3xl font-bold text-gray-900">{averageDuration}</p>
                <p className="text-xs text-gray-500">dagen per bord</p>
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
                {isLoadingInventory || !inventorySummary ? (
                  <div className="loading-spinner"></div>
                ) : (
                  <>
                    <p className="text-3xl font-bold text-gray-900">{inventorySummary.totalAvailable}</p>
                    <p className="text-xs text-gray-500">
                      {inventorySummary.totalInUse} van {inventorySummary.totalBoards} in gebruik<br/>
                      <span className="text-blue-500">{inventorySummary.totalExclusiveAllocations} exclusief</span> • 
                      <span className="text-green-500">{inventorySummary.sharedPoolSize} gedeeld</span>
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
              Centrale Kaart
            </h3>
            <p className="text-sm text-gray-500">Alle borden in het systeem</p>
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
                />
                <SignMap signs={allSigns} showPreview={true} />
              </MapContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-80 bg-gray-50 border-l border-gray-200 p-4">
        <div className="space-y-4">
        {/* Battery Warnings */}
        {batteryWarnings.length > 0 && (
          <div className="premium-card border-red-200">
            <div className="p-4 border-b border-red-200/50 bg-gradient-to-r from-red-50 to-orange-50">
              <div className="flex items-center">
                <AlertTriangle size={20} className="text-red-600 mr-2" />
                <div>
                  <h3 className="text-lg font-bold text-red-800">Batterij Waarschuwingen</h3>
                  <p className="text-sm text-red-600">{batteryWarnings.length} borden hebben batterijvervanging nodig</p>
                </div>
              </div>
            </div>
            
            <div className="p-4">
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {batteryWarnings.map(sign => (
                  <div 
                    key={sign.id}
                    className="p-3 border-2 border-red-300 rounded-xl bg-gradient-to-r from-red-50 to-orange-50 hover:from-red-100 hover:to-orange-100 transition-all duration-300 transform hover:scale-105"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-red-800 truncate">{sign.companyName}</p>
                        <div className="text-xs text-red-600 ml-2 flex-shrink-0">
                          {sign.daysSinceReference} dagen
                        </div>
                      </div>
                      
                      <div className="text-xs text-red-700">
                        <div>{sign.address}</div>
                        <div className="flex items-center mt-1">
                          <Battery size={12} className="mr-1" />
                          <span>{sign.lastBatteryChange} batterij - {sign.daysSinceReference} dagen oud</span>
                        </div>
                      </div>
                      
                      <button
                        onClick={() => handleRequestBatteryReplacement(sign.id)}
                        disabled={isProcessingBattery.has(sign.id)}
                        className={`w-full btn btn-sm btn-warning flex items-center justify-center ${
                          isProcessingBattery.has(sign.id) ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        <Battery size={14} className="mr-1" />
                        {isProcessingBattery.has(sign.id) ? 'Verwerken...' : 'Vervang Batterij'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        {/* Recent Requests Tab */}
        <div className="premium-card">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md mr-3">
                <Clock size={16} className="text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent">
                  Nieuwe Aanvragen
                </h3>
                <p className="text-sm text-gray-500">Chronologisch overzicht</p>
              </div>
            </div>
          </div>
          
          <div className="p-4">
            {recentRequests.length === 0 ? (
              <div className="text-center py-6 text-gray-500">
                <p className="text-sm">Geen nieuwe aanvragen</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {recentRequests.map(sign => (
                  <div 
                    key={sign.id}
                    className="p-3 border border-gray-200/50 rounded-xl hover:border-primary-blue cursor-pointer transition-all duration-300 hover:shadow-md hover:bg-blue-50/30"
                    onClick={() => handleSignClick(sign)}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium truncate">{sign.companyName}</p>
                        <div className="text-xs text-gray-400 ml-2 flex-shrink-0">
                          {formatDateInDutch(new Date(sign.updatedAt))}
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2 flex-wrap">
                        {sign.soldStatus === 'requested' ? (
                          <span className="status-badge status-confirmed text-xs whitespace-nowrap">
                            Verkocht aangevraagd
                          </span>
                        ) : (
                          <span className={`status-badge status-${sign.status} text-xs whitespace-nowrap`}>
                            {getStatusText(sign.status)}
                          </span>
                        )}
                        
                        <span className="text-xs text-gray-500 whitespace-nowrap">
                          {sign.boardType === 'lichtbord-batterij' ? 'Met batterij' :
                           sign.boardType === 'lichtbord-kabel' ? 'Zonder batterij' :
                           sign.boardType === 'zomerbord' ? 'Zomerbord' :
                           'Onbekend type'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Selected Sign Details */}
        {selectedSign && (
          <div className="premium-card">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-green-600 rounded-lg flex items-center justify-center shadow-md mr-3">
                    <Calendar size={16} className="text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold bg-gradient-to-r from-gray-800 to-blue-600 bg-clip-text text-transparent">
                      Bestelling Details
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedSign(null)}
                  className="ml-auto text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            
            <div className="p-4">
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900">{selectedSign.companyName}</h4>
                  <p className="text-sm text-gray-600">{selectedSign.address}</p>
                </div>
                
                <div>
                  <span className={`status-badge status-${selectedSign.status}`}>
                    {getStatusText(selectedSign.status)}
                  </span>
                  {selectedSign.soldStatus && selectedSign.soldStatus !== 'none' && (
                    <div className="mt-2">
                      <span className="status-badge status-confirmed text-xs">
                        {selectedSign.soldStatus === 'requested' ? 'Verkocht bordje aangevraagd' :
                         selectedSign.soldStatus === 'confirmed' ? 'Verkocht bordje bevestigd' :
                         selectedSign.soldStatus === 'placed' ? 'Verkocht bordje geplaatst' : ''}
                      </span>
                    </div>
                  )}
                </div>
                
                {selectedSign.imageUrl && (
                  <div>
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Bordafbeelding</h5>
                    <div className="w-full h-32 rounded-xl overflow-hidden border border-gray-200/50 shadow-md hover:shadow-lg transition-shadow duration-300">
                      <div 
                        style={{
                          width: '100%',
                          height: '100%',
                          backgroundImage: `url(${selectedSign.imageUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      ></div>
                    </div>
                  </div>
                )}
                
                {/* Proof Images */}
                {(selectedSign.proofImages?.placed || selectedSign.proofImages?.removed || selectedSign.proofImages?.sold) && (
                  <div>
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Bewijsmateriaal</h5>
                    <div className="space-y-2">
                      {selectedSign.proofImages?.placed && (
                        <div className="flex items-center space-x-2">
                          <div className="w-12 h-12 rounded-xl overflow-hidden border border-green-200 shadow-md hover:shadow-lg transition-shadow duration-300">
                            <div 
                              style={{
                                width: '100%',
                                height: '100%',
                                backgroundImage: `url(${selectedSign.proofImages.placed})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }}
                              onClick={() => handleViewProofImage(selectedSign.proofImages.placed, 'placed', selectedSign.address)}
                              className="cursor-pointer"
                            ></div>
                          </div>
                          <span className="text-sm text-green-600">Bewijs van plaatsing</span>
                        </div>
                      )}
                      
                      {selectedSign.proofImages?.removed && (
                        <div className="flex items-center space-x-2">
                          <div className="w-12 h-12 rounded-xl overflow-hidden border border-red-200 shadow-md hover:shadow-lg transition-shadow duration-300">
                            <div 
                              style={{
                                width: '100%',
                                height: '100%',
                                backgroundImage: `url(${selectedSign.proofImages.removed})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }}
                              onClick={() => handleViewProofImage(selectedSign.proofImages.removed, 'removed', selectedSign.address)}
                              className="cursor-pointer"
                            ></div>
                          </div>
                          <span className="text-sm text-red-600">Bewijs van ophaling</span>
                        </div>
                      )}
                      
                      {selectedSign.proofImages?.sold && (
                        <div className="flex items-center space-x-2">
                          <div className="w-12 h-12 rounded-xl overflow-hidden border border-purple-200 shadow-md hover:shadow-lg transition-shadow duration-300">
                            <div 
                              style={{
                                width: '100%',
                                height: '100%',
                                backgroundImage: `url(${selectedSign.proofImages.sold})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }}
                              onClick={() => handleViewProofImage(selectedSign.proofImages.sold, 'sold', selectedSign.address)}
                              className="cursor-pointer"
                            ></div>
                          </div>
                          <span className="text-sm text-purple-600">Bewijs van verkocht bordje</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                <div className="text-xs text-gray-500">
                  <p>Aangemaakt: {formatDateInDutch(new Date(selectedSign.createdAt))}</p>
                  <p>Laatste update: {formatDateInDutch(new Date(selectedSign.updatedAt))}</p>
                </div>
              </div>
            </div>
          </div>
        )}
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
  );
}

export default AdminDashboardTab;