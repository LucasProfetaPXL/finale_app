import React, { useState, useEffect } from 'react';
import { useSigns } from '../../context/SignsContext';
import { Search, Check, X, Download, Users, Eye, TrendingUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { distributeWorkAmongEmployees } from '../../utils/workDistribution';
import { downloadImage } from '../../utils/imageUtils';
import { formatAddress } from '../../utils/addressFormatter.tsx';
import toast from 'react-hot-toast';
import ImageViewerModal from '../common/ImageViewerModal';

type SubTabType = 'requested' | 'confirmed' | 'placed';

function SoldSignsTab() {
  const { signs, updateSoldStatus } = useSigns();
  const [activeSubTab, setActiveSubTab] = useState<SubTabType>('requested');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSigns, setSelectedSigns] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [workDistribution, setWorkDistribution] = useState<any[]>([]);
  const [showDistribution, setShowDistribution] = useState(false);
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
  
  // Filter signs by sold status and search query
  const filteredSigns = signs.filter(sign => {
    const statusMatch = sign.soldStatus === activeSubTab;
    
    if (!statusMatch) return false;
    
    if (!searchQuery) return true;
    
    const query = searchQuery.toLowerCase();
    return (
      sign.address.toLowerCase().includes(query) ||
      sign.companyName.toLowerCase().includes(query)
    );
  });

  // Calculate work distribution when sold-confirmed signs change
  useEffect(() => {
    const confirmedSigns = signs.filter(sign => sign.status === 'confirmed');
    const removalSigns = signs.filter(sign => sign.status === 'removal-confirmed');
    const soldSigns = signs.filter(sign => sign.soldStatus === 'confirmed');
    
    if (confirmedSigns.length > 0 || removalSigns.length > 0 || soldSigns.length > 0) {
      const distribution = distributeWorkAmongEmployees(confirmedSigns, removalSigns, soldSigns);
      setWorkDistribution(distribution);
    } else {
      setWorkDistribution([]);
    }
  }, [signs]);

  // Dutch date formatting function
  const formatDateInDutch = (date: Date) => {
    return formatDistanceToNow(date, { 
      addSuffix: true, 
      locale: nl 
    });
  };

  const handleDownloadImage = (imageUrl: string, address: string) => {
    downloadImage(imageUrl, `bord_${address.replace(/[^a-zA-Z0-9]/g, '_')}`);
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

  const handleToggleSelect = (id: string) => {
    setSelectedSigns(prev => {
      if (prev.includes(id)) {
        return prev.filter(signId => signId !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleSelectAll = () => {
    if (selectedSigns.length === filteredSigns.length) {
      setSelectedSigns([]);
    } else {
      setSelectedSigns(filteredSigns.map(sign => sign.id));
    }
  };

  const handleConfirmSold = () => {
    if (selectedSigns.length === 0) {
      toast.error('Selecteer ten minste één verkocht aanvraag');
      return;
    }
    
    setIsSubmitting(true);
    
    setTimeout(() => {
      selectedSigns.forEach(id => {
        updateSoldStatus(id, 'confirmed');
      });
      
      setSelectedSigns([]);
      setIsSubmitting(false);
      toast.success('Verkocht aanvragen bevestigd! Werk wordt automatisch verdeeld onder werknemers.');
    }, 800);
  };

  const getSubTabTitle = (subTab: SubTabType) => {
    switch(subTab) {
      case 'requested': return 'Verkocht Aangevraagd';
      case 'confirmed': return 'Verkocht Bevestigd';
      case 'placed': return 'Verkocht Bordje Geplaatst';
    }
  };

  const getSubTabCount = (subTab: SubTabType) => {
    return signs.filter(sign => sign.soldStatus === subTab).length;
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Verkochte Borden</h2>
      
      {/* Work Distribution Overview for Sold Signs */}
      {workDistribution.length > 0 && activeSubTab === 'confirmed' && (
        <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Users size={20} className="text-purple-600 mr-2" />
              <div>
                <h3 className="font-medium text-purple-800">Werkverdeling Actief</h3>
                <p className="text-sm text-purple-600">
                  Verkocht bordjes zijn verdeeld onder {workDistribution.length} werknemers
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowDistribution(!showDistribution)}
              className="btn btn-sm btn-secondary"
            >
              {showDistribution ? 'Verberg' : 'Toon'} Verdeling
            </button>
          </div>
          
          {showDistribution && (
            <div className="mt-4 pt-4 border-t border-purple-200">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {workDistribution.map(assignment => (
                  <div key={assignment.employeeId} className="bg-white p-3 rounded border border-purple-200">
                    <h4 className="font-medium text-purple-800">{assignment.employeeName}</h4>
                    <div className="text-sm text-purple-600 mt-1">
                      <div>📍 {assignment.placementSigns.length} borden plaatsen</div>
                      <div>🔄 {assignment.removalSigns.length} borden ophalen</div>
                      <div>💰 {assignment.soldSigns.length} verkocht bordjes</div>
                      <div className="font-medium">Totaal: {assignment.totalSigns} borden</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-2 px-4">
            <button
              className={`py-3 px-4 flex items-center border-b-2 font-medium text-sm ${
                activeSubTab === 'requested'
                  ? 'border-primary-blue text-primary-blue'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              onClick={() => {
                setActiveSubTab('requested');
                setSelectedSigns([]);
              }}
            >
              <span>{getSubTabTitle('requested')}</span>
              <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs bg-gray-100">
                {getSubTabCount('requested')}
              </span>
            </button>
            
            <button
              className={`py-3 px-4 flex items-center border-b-2 font-medium text-sm ${
                activeSubTab === 'confirmed'
                  ? 'border-primary-blue text-primary-blue'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              onClick={() => {
                setActiveSubTab('confirmed');
                setSelectedSigns([]);
              }}
            >
              <span>{getSubTabTitle('confirmed')}</span>
              <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs bg-gray-100">
                {getSubTabCount('confirmed')}
              </span>
            </button>
            
            <button
              className={`py-3 px-4 flex items-center border-b-2 font-medium text-sm ${
                activeSubTab === 'placed'
                  ? 'border-primary-blue text-primary-blue'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              onClick={() => {
                setActiveSubTab('placed');
                setSelectedSigns([]);
              }}
            >
              <span>{getSubTabTitle('placed')}</span>
              <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs bg-gray-100">
                {getSubTabCount('placed')}
              </span>
            </button>
          </nav>
        </div>
        
        <div className="p-4">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center">
              <div className="relative mr-2">
                <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Zoek borden..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 py-2 pr-3 border border-gray-300 rounded-md text-sm w-48"
                />
              </div>
              
              {activeSubTab === 'requested' && (
                <button
                  onClick={handleSelectAll}
                  className="text-sm text-primary-blue hover:text-blue-700"
                >
                  {selectedSigns.length === filteredSigns.length && filteredSigns.length > 0 
                    ? 'Deselecteer Alles' 
                    : 'Selecteer Alles'}
                </button>
              )}
            </div>
            
            {activeSubTab === 'requested' && (
              <button
                onClick={handleConfirmSold}
                disabled={selectedSigns.length === 0 || isSubmitting}
                className={`btn ${
                  selectedSigns.length === 0
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'btn-success'
                } ${isSubmitting ? 'opacity-75 cursor-wait' : ''}`}
              >
                {isSubmitting 
                  ? 'Verwerken...' 
                  : `Bevestig Verkocht (${selectedSigns.length})`}
              </button>
            )}
          </div>
          
          {filteredSigns.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              <TrendingUp size={48} className="mx-auto text-gray-300 mb-4" />
              <p>Geen borden met status "{getSubTabTitle(activeSubTab).toLowerCase()}" gevonden</p>
            </div>
          ) : (
            <div className="fixed-height-container">
              <div className="space-y-2 p-2">
                {filteredSigns.map(sign => (
                  <div 
                    key={sign.id}
                    className={`p-4 rounded-md border transition-colors ${
                      activeSubTab === 'requested' && selectedSigns.includes(sign.id)
                        ? 'border-primary-blue bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center">
                          {activeSubTab === 'requested' && (
                            <input
                              type="checkbox"
                              className="mr-3 h-5 w-5 text-primary-blue rounded border-gray-300 focus:ring-primary-blue"
                              checked={selectedSigns.includes(sign.id)}
                              onChange={() => handleToggleSelect(sign.id)}
                            />
                          )}
                          <div>
                            <p className="font-medium">{sign.companyName}</p>
                            <p className="text-sm text-gray-600">{formatAddress(sign.address)}</p>
                          </div>
                        </div>
                        
                        <div className={`flex items-center mt-2 ${activeSubTab === 'requested' ? 'ml-8' : ''}`}>
                          <span className="status-badge status-confirmed">
                            {activeSubTab === 'requested' ? 'Verkocht bordje aangevraagd' :
                             activeSubTab === 'confirmed' ? 'Verkocht bordje bevestigd' :
                             'Verkocht bordje geplaatst'}
                          </span>
                          <span className="text-xs text-gray-500 ml-2">
                            {activeSubTab === 'requested' 
                              ? `Aangevraagd ${formatDateInDutch(new Date(sign.soldRequestedAt || sign.updatedAt))}`
                              : `Bijgewerkt ${formatDateInDutch(new Date(sign.updatedAt))}`
                            }
                          </span>
                        </div>
                        
                        {/* Show original sign status */}
                        <div className={`mt-2 ${activeSubTab === 'requested' ? 'ml-8' : ''}`}>
                          <span className={`status-badge status-${sign.status} text-xs`}>
                            Oorspronkelijke status: {sign.status === 'placed' ? 'Geplaatst' : sign.status}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {/* Show sold proof if available */}
                        {sign.proofImages?.sold && (
                          <button
                            onClick={() => handleViewProofImage(sign.proofImages!.sold!, 'sold', sign.address)}
                            className="w-8 h-8 rounded-md overflow-hidden border border-purple-200 cursor-pointer hover:opacity-80 transition-opacity"
                            title="Bekijk bewijs van verkocht bordje"
                          >
                            <div 
                              style={{
                                width: '100%',
                                height: '100%',
                                backgroundImage: `url(${sign.proofImages.sold})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }}
                            ></div>
                          </button>
                        )}
                        
                        {sign.imageUrl && (
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => handleDownloadImage(sign.imageUrl!, sign.address)}
                              className="text-gray-500 hover:text-gray-700"
                              title="Download afbeelding"
                            >
                              <Download size={16} />
                            </button>
                            <div className="w-16 h-16 rounded-md overflow-hidden border border-gray-200">
                              <div 
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  backgroundImage: `url(${sign.imageUrl})`,
                                  backgroundSize: 'cover',
                                  backgroundPosition: 'center',
                                }}
                              ></div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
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

export default SoldSignsTab;