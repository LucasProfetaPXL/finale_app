import React, { useState, useEffect } from 'react';
import { useSigns } from '../../context/SignsContext';
import { Search, X, Download, Battery, Users, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { getEmployeeWorkAssignment } from '../../utils/workDistribution';
import { downloadImage } from '../../utils/imageUtils';
import { formatAddress } from '../../utils/addressFormatter.tsx';
import { 
  saveEmployeeTask, 
  getCompletedTaskSignIds 
} from '../../lib/supabaseService';
import toast from 'react-hot-toast';
import ConfirmModal from '../common/ConfirmModal';

function EmployeeBatteryReplacementTab() {
  const { updateSign, getSignById, allSigns } = useSigns();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSigns, setSelectedSigns] = useState<string[]>([]);
  const [assignedSigns, setAssignedSigns] = useState<any[]>([]);
  const [workAssignment, setWorkAssignment] = useState<any>(null);
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedSignForConfirm, setSelectedSignForConfirm] = useState<string | null>(null);
  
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
  
  // Load completed tasks from Supabase
  useEffect(() => {
    const loadCompletedTasks = async () => {
      if (currentUser && currentUser.id) {
        try {
          console.log(`📡 Loading completed battery tasks from Supabase for employee ${currentUser.username}`);
          const completedSignIds = await getCompletedTaskSignIds(currentUser.id, 'battery_replacement');
          setCompletedTasks(new Set(completedSignIds));
          console.log(`✅ Loaded ${completedSignIds.length} completed battery tasks from Supabase`);
        } catch (error) {
          console.error('❌ Error loading completed battery tasks from Supabase:', error);
          toast.error('Fout bij laden van voltooide taken uit database');
        }
      }
    };

    loadCompletedTasks();
  }, [currentUser?.id]);

  // Load work assignment ONLY ONCE on mount
  useEffect(() => {
    if (currentUser && currentUser.id) {
      console.log(`👤 Loading work assignment for employee: ${currentUser.username}`);
      const assignment = getEmployeeWorkAssignment(currentUser.id, allSigns);
      setWorkAssignment(assignment);
      
      if (assignment) {
        console.log(`📋 Employee ${currentUser.username} assigned ${assignment.batteryReplacementSigns.length} battery replacement signs`);
        setAssignedSigns(assignment.batteryReplacementSigns);
      } else {
        console.log(`❌ No work assignment found for employee: ${currentUser.username}`);
        setAssignedSigns([]);
      }
    }
  }, [currentUser?.id, allSigns.length]); // Only depend on length to avoid infinite loops

  // Filter out completed tasks from display
  const activeSigns = assignedSigns.filter(sign => !completedTasks.has(sign.id));
  
  const filteredSigns = activeSigns.filter(sign => {
    if (!searchQuery) return true;
    
    const query = searchQuery.toLowerCase();
    return (
      sign.address.toLowerCase().includes(query) ||
      sign.companyName.toLowerCase().includes(query)
    );
  });

  // Dutch date formatting function
  const formatDateInDutch = (date: Date) => {
    return formatDistanceToNow(date, { 
      addSuffix: true, 
      locale: nl 
    });
  };

  const handleToggleSelect = (id: string) => {
    if (selectedSigns.includes(id)) {
      setSelectedSigns([]);
    } else {
      // Only allow single selection for battery replacement tasks
      setSelectedSigns([id]);
    }
  };

  const handleBatteryReplacement = () => {
    if (selectedSigns.length === 0) {
      toast.error('Selecteer ten minste één bord');
      return;
    }
    
    if (selectedSigns.length !== 1) {
      toast.error('Selecteer precies één bord voor batterijvervanging');
      return;
    }
    
    setSelectedSignForConfirm(selectedSigns[0]);
    setShowConfirmModal(true);
  };

  const handleConfirmBatteryReplacement = async () => {
    if (selectedSignForConfirm) {
      console.log(`🔄 Completing battery replacement task for sign ${selectedSignForConfirm}`);
      
      const currentSign = getSignById(selectedSignForConfirm);
      if (currentSign) {
        console.log(`📋 Current sign found:`, currentSign.id);
        
        // Update with battery replacement info
        updateSign(selectedSignForConfirm, {
          batteryReplacedAt: new Date().toISOString(),
          batteryReplacementRequested: false
        });
        
        console.log(`💾 Updated sign with battery replacement info`);
        
        // Save completed task to Supabase
        try {
          const success = await saveEmployeeTask(currentUser.id, 'battery_replacement', selectedSignForConfirm);
          if (success) {
            console.log(`✅ Battery replacement task saved to Supabase successfully`);
          } else {
            console.error(`❌ Failed to save battery replacement task to Supabase`);
            toast.error('Fout bij opslaan van voltooide taak');
          }
        } catch (error) {
          console.error(`❌ Error saving battery replacement task to Supabase:`, error);
          toast.error('Fout bij opslaan van voltooide taak');
        }
      } else {
        console.error(`❌ Sign ${selectedSignForConfirm} not found when trying to save battery replacement`);
      }
      
      // Mark task as completed locally (for immediate UI update)
      setCompletedTasks(prev => {
        const newSet = new Set(prev);
        newSet.add(selectedSignForConfirm);
        console.log(`✅ Battery replacement task ${selectedSignForConfirm} marked as completed locally for employee`);
        return newSet;
      });
      
      // Clear selection
      setSelectedSigns([]);
      setSelectedSignForConfirm(null);
      
      toast.success('Taak voltooid - batterij vervangen!');
      
      // Trigger global data refresh to update all components
      window.dispatchEvent(new CustomEvent('dataUpdated', {
        detail: { type: 'all', timestamp: Date.now() }
      }));
    }
  };

  const handleDownloadImage = (imageUrl: string, address: string) => {
    downloadImage(imageUrl, address);
  };

  return (
    <div>
      <h2 className="text-lg font-bold mb-4">Batterij Vervangen</h2>
      
      <div className="bg-gray-50 rounded-lg border border-gray-200">
        <div className="p-4">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center">
              <div className="relative mr-2">
                <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Zoek op adres of bedrijfsnaam..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                />
              </div>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-500">
                {filteredSigns.length} bord{filteredSigns.length !== 1 ? 'en' : ''}
              </span>
            </div>
          </div>
          
          <div className="h-[calc(100vh-400px)] overflow-y-auto border border-gray-200 rounded-lg bg-white">
            {filteredSigns.length === 0 ? (
              <div className="text-center py-10 text-gray-500">
                {activeSigns.length === 0 ? (
                  <div>
                    <p>Geen batterijen toegewezen voor vervanging</p>
                    {completedTasks.size > 0 && (
                      <p className="text-sm text-green-600 mt-2">
                        ✅ {completedTasks.size} taken voltooid
                      </p>
                    )}
                  </div>
                ) : (
                  <p>Geen borden gevonden die voldoen aan uw zoekcriteria</p>
                )}
              </div>
            ) : (
              <div className="space-y-2 p-3">
                {filteredSigns.map(sign => (
                  <div 
                    key={sign.id}
                    className={`p-3 rounded-md border transition-colors ${
                      selectedSigns.includes(sign.id)
                        ? 'border-primary-blue bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            className="mr-3 h-4 w-4 text-primary-blue rounded border-gray-300 focus:ring-primary-blue"
                            checked={selectedSigns.includes(sign.id)}
                            onChange={() => handleToggleSelect(sign.id)}
                          />
                          <div>
                            <p className="font-medium text-sm">{sign.companyName}</p>
                            <p className="text-xs text-gray-600">{sign.address}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center mt-2 ml-7">
                          <span className="status-badge status-removal-confirmed text-xs">
                            Batterij vervangen nodig
                          </span>
                          <span className="text-xs text-gray-500 ml-2">
                            {formatDateInDutch(new Date(sign.updatedAt))}
                          </span>
                        </div>

                        {/* Show battery info */}
                        <div className="ml-7 mt-2 p-2 bg-yellow-50 rounded text-xs">
                          <div className="text-yellow-700">
                            🔋 Batterij {sign.batteryReplacedAt ? 'vervangen' : 'origineel'}
                          </div>
                          {sign.batteryReplacedAt && (
                            <div className="text-yellow-700">
                              📅 Laatste vervanging: {formatDateInDutch(new Date(sign.batteryReplacedAt))}
                            </div>
                          )}
                          <div className="text-yellow-700">
                            ⚠️ Vervanging nodig na 10+ dagen gebruik
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center">
                        {sign.imageUrl && (
                          <div className="flex items-center space-x-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadImage(sign.imageUrl!, sign.address);
                              }}
                              className="text-gray-500 hover:text-gray-700"
                              title="Download afbeelding"
                            >
                              <Download size={12} />
                            </button>
                            <div className="w-12 h-12 rounded-md overflow-hidden border border-gray-200">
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
            )}
          </div>
        </div>
        
        {/* Fixed action button at bottom */}
        <div className="p-4 border-t border-gray-200 bg-white">
          <button
            onClick={handleBatteryReplacement}
            disabled={selectedSigns.length === 0}
            className={`btn w-full ${
              selectedSigns.length === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'btn-warning'
            } flex items-center justify-center`}
          >
            <Battery size={16} className="mr-2" />
            {selectedSigns.length === 1 
              ? 'Batterij Vervangen (1)' 
              : 'Selecteer 1 Bord'}
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={showConfirmModal}
        onClose={() => {
          setShowConfirmModal(false);
          setSelectedSignForConfirm(null);
        }}
        onConfirm={handleConfirmBatteryReplacement}
        title="Batterij Vervanging Bevestigen"
        message="Weet u zeker dat u de batterij heeft vervangen voor dit bord?"
        confirmText="Ja, Batterij Vervangen"
        type="warning"
        icon="warning"
      />
    </div>
  );
}

export default EmployeeBatteryReplacementTab;