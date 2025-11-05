import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { SignData, SignStatus, Company } from '../types';
import { mockSigns } from '../data/mockData';
import { differenceInHours, addHours } from 'date-fns';
import { v4 as uuidv4 } from '../utils/uuid';
import { clearWorkAssignments } from '../utils/workDistribution';
import { supabase } from '../lib/supabase';
import { 
  getSignsFromSupabase, 
  saveSignToSupabase, 
  initializeSupabaseData 
} from '../lib/supabaseService';
import toast from 'react-hot-toast';

// Local storage keys
const STORAGE_KEY_SIGNS = 'allSigns';
const STORAGE_KEY_TRASHED_SIGNS = 'allTrashedSigns';

interface SignsContextType {
  signs: SignData[];
  companies: Company[];
  addSign: (sign: SignData) => void;
  updateSign: (id: string, updates: Partial<SignData>) => void;
  updateSignStatus: (id: string, newStatus: SignStatus) => void;
  updateSoldStatus: (id: string, soldStatus: 'requested' | 'confirmed' | 'placed') => void;
  deleteSign: (id: string) => void;
  getSigns: (status?: SignStatus, companyName?: string, search?: string) => SignData[];
  getSignById: (id: string) => SignData | undefined;
  markSendToTrash: (id: string) => void;
  restoreFromTrash: (id: string) => void;
  emptyTrash: () => void;
  trashedSigns: SignData[];
  getAllSigns: () => SignData[]; // For admin access
  getVisibleSigns: () => SignData[]; // For map and general display (excludes old removed signs)
  getAllSignsIncludingHidden: () => SignData[]; // For invoices and costs (includes all signs)
  allSigns: SignData[]; // Raw signs data for work distribution
}

const SignsContext = createContext<SignsContextType | undefined>(undefined);

export function SignsProvider({ children }: { children: ReactNode }) {
  const [allSigns, setAllSigns] = useState<SignData[]>([]);
  const [isSignsLoaded, setIsSignsLoaded] = useState(false);
  const [allTrashedSigns, setAllTrashedSigns] = useState<SignData[]>([]);
  const [isTrashedSignsLoaded, setIsTrashedSignsLoaded] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [useSupabase, setUseSupabase] = useState(true); // Force Supabase usage
  const [isSupabaseReady, setIsSupabaseReady] = useState(true); // Assume ready

  // Initialize Supabase and check if we should use it
  useEffect(() => {
    const initSupabase = async () => {
      console.log('🔍 Checking Supabase availability...');

      // Test Supabase connection first
      try {
        const { data, error } = await supabase.from('signs').select('count').limit(1);

        if (error) {
          console.error('❌ Supabase connection failed:', error);
          toast.error('Kan geen verbinding maken met Supabase. Controleer of je project actief is.', {
            duration: 5000
          });
          setIsSupabaseReady(false);
          setUseSupabase(false);
          return;
        }

        setIsSupabaseReady(true);
        setUseSupabase(true);
        console.log('✅ Supabase connection successful');
        toast.success('Verbonden met Supabase - data wordt veilig opgeslagen in de cloud', {
          duration: 3000
        });
      } catch (error) {
        console.error('❌ Supabase connection test failed:', error);
        toast.error('Kan geen verbinding maken met Supabase. Controleer je internetverbinding en Supabase project status.', {
          duration: 5000
        });
        setIsSupabaseReady(false);
        setUseSupabase(false);
      }
    };

    initSupabase();
  }, []);

  // Get current user info
  const getCurrentUser = () => {
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
      try {
        const user = JSON.parse(currentUser);
        // Normalize the id field - use userId if id is missing
        if (!user.id && user.userId) {
          user.id = user.userId;
        }
        return user;
      } catch (error) {
        console.error('Error parsing currentUser:', error);
        return null;
      }
    }
    return null;
  };

  // Check if a removed sign should be hidden (after 24 hours)
  const shouldHideRemovedSign = (sign: SignData): boolean => {
    // Hide removed signs immediately (no 24 hour wait)
    return sign.status === 'removed';
  };

  // Filter signs for current user (unless admin) and exclude old removed signs
  const getFilteredSigns = (includeHiddenRemoved = false) => {
    const user = getCurrentUser();
    if (!user) return [];
    
    let signs = allSigns;
    
    // Filter by user unless admin or employee
    if (!user.isAdmin && !user.isEmployee) {
      signs = signs.filter(sign => sign.userId === user.id);
      console.log(`👤 User ${user.username} filtered signs: ${signs.length} of ${allSigns.length} total`);
    }
    
    // Filter out old removed signs unless specifically requested
    if (!includeHiddenRemoved) {
      signs = signs.filter(sign => !shouldHideRemovedSign(sign));
    }
    
    return signs;
  };

  // Get visible signs (for map and general display)
  const getVisibleSigns = () => {
    return getFilteredSigns(false);
  };

  // Get all signs including hidden ones (for invoices and costs)
  const getAllSignsIncludingHidden = () => {
    const user = getCurrentUser();
    if (!user) return [];
    
    if (user.isAdmin || user.isEmployee) {
      return allSigns; // Admin sees all signs including hidden
    }
    
    // Regular users see their own signs including hidden removed ones
    return allSigns.filter(sign => sign.userId === user.id);
  };

  const getFilteredTrashedSigns = () => {
    const user = getCurrentUser();
    if (!user) return [];
    
    const trashedSigns = allSigns.filter(sign => sign.status === 'trashed');
    
    if (user.isAdmin) {
      return trashedSigns; // Admin sees all trashed signs
    }
    
    // Regular users only see their own trashed signs
    return trashedSigns.filter(sign => sign.userId === user.id);
  };

  // Initialize with mock data
  useEffect(() => {
    // Load signs ONLY from Supabase - no localStorage
    if (!isSignsLoaded && isSupabaseReady !== undefined) {
      console.log('🔄 Loading signs from Supabase only...');

      // Load from Supabase only if it's ready
      if (useSupabase && isSupabaseReady) {
        const loadFromSupabase = async () => {
          try {
            console.log('📡 Loading signs from Supabase...');
            const supabaseSigns = await getSignsFromSupabase();

            console.log(`✅ Loaded ${supabaseSigns.length} signs from Supabase`);
            setAllSigns(supabaseSigns);

          } catch (error) {
            console.error('❌ Error loading signs from Supabase:', error);
            toast.error('Fout bij laden van data uit Supabase. Controleer of je Supabase project actief is.', {
              duration: 5000
            });
            // Start with empty array if Supabase fails
            setAllSigns([]);
          }
        };
        loadFromSupabase();
      } else {
        console.warn('⚠️ Supabase not ready, starting with empty data');
        setAllSigns([]);
      }

      setIsSignsLoaded(true);
    }
  }, [isSignsLoaded, isSupabaseReady, useSupabase]);

  // Save signs to Supabase (primary) and localStorage (backup)
  useEffect(() => {
    if (isSignsLoaded) {
      console.log(`☁️ Using Supabase as primary storage for ${allSigns.length} signs`);
      // Individual saves are handled by each operation
      // NO localStorage backup to avoid ID conflicts
    }
  }, [allSigns, isSignsLoaded]);

  // Load trashed signs (keep localStorage for now)
  useEffect(() => {
    if (!isTrashedSignsLoaded) {
      console.log('🔄 Loading trashed signs from Supabase...');
      // Load trashed signs from Supabase instead of localStorage
      const loadTrashedFromSupabase = async () => {
        try {
          const { data, error } = await supabase
            .from('signs')
            .select('*')
            .eq('status', 'trashed')
            .order('created_at', { ascending: false });
          
          if (error) {
            console.error('Error loading trashed signs from Supabase:', error);
            setAllTrashedSigns([]);
          } else {
            console.log(`✅ Loaded ${data.length} trashed signs from Supabase`);
            setAllTrashedSigns(data.map(sign => ({
              id: sign.id,
              userId: sign.user_id,
              companyName: sign.company_name,
              address: sign.address,
              boardType: sign.board_type,
              lat: sign.lat,
              lng: sign.lng,
              status: sign.status,
              invoiceStatus: sign.invoice_status,
              imageUrl: sign.image_url,
              createdAt: sign.created_at,
              updatedAt: sign.updated_at,
              placedAt: sign.placed_at,
              removalRequestedAt: sign.removal_requested_at,
              trashedAt: sign.trashed_at,
              statusHistory: sign.status_history || [],
              adminNotes: sign.admin_notes,
              placementDetails: sign.placement_details || {},
              proofImages: sign.proof_images || {}
            })));
          }
        } catch (error) {
          console.error('Error fetching trashed signs:', error);
          setAllTrashedSigns([]);
        }
      };
      
      loadTrashedFromSupabase();
      setIsTrashedSignsLoaded(true);
    }
  }, [isTrashedSignsLoaded]);

  // Load trashed signs
  useEffect(() => {
    // Load trashed signs
    if (!isTrashedSignsLoaded) {
      console.log('🔄 Loading trashed signs from localStorage...');
      const savedTrashedSigns = localStorage.getItem(STORAGE_KEY_TRASHED_SIGNS);
      if (savedTrashedSigns) {
        try {
          const parsedTrashedSigns = JSON.parse(savedTrashedSigns);
          console.log(`✅ Loaded ${parsedTrashedSigns.length} trashed signs from localStorage`);
          setAllTrashedSigns(parsedTrashedSigns);
        } catch (error) {
          console.error('❌ Error loading trashed signs:', error);
          setAllTrashedSigns([]);
        }
      } else {
        console.log('ℹ️ No trashed signs found in localStorage');
        setAllTrashedSigns([]);
      }
      setIsTrashedSignsLoaded(true);
    }
  }, [isTrashedSignsLoaded]);

  // Save signs to localStorage whenever they change
  useEffect(() => {
    // NO MORE localStorage saving - Supabase only
    console.log(`☁️ Signs are managed in Supabase only - no localStorage backup`);
  }, [allSigns, isSignsLoaded]);

  // Update companies when signs change
  useEffect(() => {
    const visibleSigns = getVisibleSigns();
    const uniqueCompanies = Array.from(
      new Set(visibleSigns.map(sign => sign.companyName))
    ).map(name => {
      const companySignsCount = visibleSigns.filter(sign => 
        sign.companyName === name && 
        sign.status !== 'trashed' && 
        sign.status !== 'deleted'
      ).length;
      
      return {
        name,
        signsCount: companySignsCount
      };
    });
    
    setCompanies(uniqueCompanies);
  }, [allSigns]);

  const addSign = (sign: SignData) => {
    const user = getCurrentUser();
    if (!user) {
      console.error('❌ No user found when trying to add sign');
      return;
    }
    
    console.log('➕ Adding new sign:', sign.address);
    console.log('👤 Adding sign for user:', user.id, user.username);
    
    // Ensure we always generate a proper UUID for new signs
    const signId = uuidv4();
    console.log('🆔 Generated new UUID for sign:', signId);
    
    const newSign = {
      ...sign,
      id: signId, // Always use a fresh UUID for new signs
      userId: user.id, // Associate sign with current user
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      invoicedPeriods: [], // Initialize empty invoiced periods array
      statusHistory: [
        { status: sign.status, date: new Date().toISOString() }
      ]
    };
    
    setAllSigns(prevSigns => [...prevSigns, newSign]);
    
    // Save to Supabase immediately
    saveSignToSupabase(newSign).then(success => {
      if (success) {
        console.log('✅ Sign saved to Supabase successfully');
      } else {
        console.error('❌ Error saving new sign to Supabase');
        toast.error('Fout bij opslaan naar database');
      }
    });
    
    // Clear work assignments when new signs are added
    clearWorkAssignments();
    
    // Immediate inventory refresh
    console.log('🔄 Triggering inventory refresh after adding sign');
    window.dispatchEvent(new CustomEvent('inventoryUpdated', {
      detail: { timestamp: Date.now() }
    }));
    window.dispatchEvent(new CustomEvent('dataUpdated', {
      detail: { type: 'inventory', timestamp: Date.now() }
    }));
  };

  const updateSign = (id: string, updates: Partial<SignData>) => {
    console.log('✏️ Updating sign:', id);
    let updatedSign: SignData | null = null;
    
    setAllSigns(prevSigns => 
      prevSigns.map(sign => 
        sign.id === id ? (
          updatedSign = { 
              ...sign, 
              ...updates, 
              updatedAt: new Date().toISOString() 
            },
          updatedSign
        ) : sign
      )
    );
    
    // Save to Supabase immediately
    if (updatedSign) {
      saveSignToSupabase(updatedSign).then(success => {
        if (!success) {
          console.error('❌ Error saving updated sign to Supabase');
          toast.error('Fout bij bijwerken in database');
        }
      });
    }
    
    // Clear work assignments when signs are updated
    clearWorkAssignments();
    
    // Trigger inventory refresh across all components - IMMEDIATE
    window.dispatchEvent(new CustomEvent('inventoryUpdated', {
      detail: { timestamp: Date.now() }
    }));
    
    console.log('🔄 Inventory update event dispatched after updating sign');
  };

  const updateSignStatus = (id: string, newStatus: SignStatus) => {
    console.log(`🔄 Updating sign status: ${id} -> ${newStatus}`);
    let updatedSign: SignData | null = null;
    
    setAllSigns(prevSigns => 
      prevSigns.map(sign => {
        if (sign.id === id) {
          updatedSign = { 
            ...sign, 
            status: newStatus, 
            updatedAt: new Date().toISOString(),
            statusHistory: [
              ...sign.statusHistory,
              { status: newStatus, date: new Date().toISOString() }
            ]
          };
          
          // If status is changing to placed, record placedAt time
          if (newStatus === 'placed' && !sign.placedAt) {
            updatedSign.placedAt = new Date().toISOString();
          }
          
          // If status is changing to removal-requested, record removalRequestedAt time
          if (newStatus === 'removal-requested' && !sign.removalRequestedAt) {
            updatedSign.removalRequestedAt = new Date().toISOString();
          }
          
          // If status is changing to removed, clear sold status
          if (newStatus === 'removed') {
            updatedSign.soldStatus = 'none';
            updatedSign.soldRequestedAt = undefined;
          }
          
          return updatedSign;
        }
        return sign;
      })
    );
    
    // Save to Supabase immediately
    if (updatedSign) {
      saveSignToSupabase(updatedSign).then(success => {
        if (!success) {
          console.error('❌ Error saving sign status update to Supabase');
          toast.error('Fout bij bijwerken status in database');
        }
      });
    }
    
    // Clear work assignments when sign status changes
    clearWorkAssignments();
    
    // Immediate inventory and work assignment refresh
    console.log('🔄 Triggering inventory and work assignment refresh after status change');
    window.dispatchEvent(new CustomEvent('inventoryUpdated', {
      detail: { timestamp: Date.now() }
    }));
    window.dispatchEvent(new CustomEvent('workAssignmentUpdated', {
      detail: { timestamp: Date.now() }
    }));
    window.dispatchEvent(new CustomEvent('dataUpdated', {
      detail: { type: 'all', timestamp: Date.now() }
    }));
  };

  const updateSoldStatus = (id: string, soldStatus: 'requested' | 'confirmed' | 'placed') => {
    console.log(`🔄 Updating sold status: ${id} -> ${soldStatus}`);
    let updatedSign: SignData | null = null;
    
    setAllSigns(prevSigns => 
      prevSigns.map(sign => {
        if (sign.id === id) {
          updatedSign = { 
            ...sign, 
            soldStatus,
            updatedAt: new Date().toISOString()
          };
          
          // If status is changing to requested, record soldRequestedAt time
          if (soldStatus === 'requested' && !sign.soldRequestedAt) {
            updatedSign.soldRequestedAt = new Date().toISOString();
          }
          
          return updatedSign;
        }
        return sign;
      })
    );
    
    // Save to Supabase immediately
    if (updatedSign) {
      saveSignToSupabase(updatedSign).then(success => {
        if (!success) {
          console.error('❌ Error saving sold status update to Supabase');
          toast.error('Fout bij bijwerken verkocht status in database');
        }
      });
    }
    
    // Clear work assignments when sold status changes
    clearWorkAssignments();
    
    // Trigger data refresh
    window.dispatchEvent(new CustomEvent('dataUpdated', {
      detail: { type: 'soldStatus', timestamp: Date.now() }
    }));
  };

  const markSendToTrash = (id: string) => {
    console.log('🗑️ Moving sign to trash:', id);
    let trashedSign: SignData | null = null;
    
    setAllSigns(prevSigns => {
      const signToTrash = prevSigns.find(sign => sign.id === id);
      if (!signToTrash) return prevSigns;
      
      trashedSign = {
        ...signToTrash,
        status: 'trashed' as SignStatus,
        trashedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        statusHistory: [
          ...signToTrash.statusHistory,
          { status: 'trashed', date: new Date().toISOString() }
        ]
      };
      
      // Clear work assignments when signs are trashed
      clearWorkAssignments();
      
      return prevSigns.map(sign => sign.id === id ? trashedSign! : sign);
    });
    
    // Save to Supabase immediately
    if (trashedSign) {
      saveSignToSupabase(trashedSign).then(success => {
        if (!success) {
          console.error('❌ Error saving trashed sign to Supabase');
          toast.error('Fout bij verplaatsen naar prullenbak in database');
        }
      });
    }
  };

  const restoreFromTrash = (id: string) => {
    console.log('♻️ Restoring sign from trash:', id);
    let restoredSign: SignData | null = null;
    
    setAllSigns(prevSigns => {
      return prevSigns.map(sign => {
        if (sign.id === id && sign.status === 'trashed') {
          const previousStatus = sign.statusHistory[sign.statusHistory.length - 2]?.status || 'removed';
          
          restoredSign = {
            ...sign,
            status: previousStatus as SignStatus,
            trashedAt: undefined,
            updatedAt: new Date().toISOString(),
            statusHistory: [
              ...sign.statusHistory,
              { status: previousStatus, date: new Date().toISOString() }
            ]
          };
          
          return restoredSign;
        }
        return sign;
      });
    });
    
    // Save to Supabase immediately
    if (restoredSign) {
      saveSignToSupabase(restoredSign).then(success => {
        if (!success) {
          console.error('❌ Error saving restored sign to Supabase');
          toast.error('Fout bij herstellen uit prullenbak in database');
        }
      });
    }
    
    // Clear work assignments when signs are restored
    clearWorkAssignments();
  };

  const emptyTrash = () => {
    console.log('🧹 Emptying trash');
    const user = getCurrentUser();
    if (!user) return;
    
    const signsToDelete: SignData[] = [];
    
    setAllSigns(prevSigns => {
      return prevSigns.map(sign => {
        if (sign.status === 'trashed') {
          const shouldDelete = user.isAdmin || sign.userId === user.id;
          if (shouldDelete) {
            const deletedSign = {
              ...sign,
              status: 'deleted' as SignStatus,
              updatedAt: new Date().toISOString(),
              statusHistory: [
                ...sign.statusHistory,
                { status: 'deleted', date: new Date().toISOString() }
              ]
            };
            signsToDelete.push(deletedSign);
            return deletedSign;
          }
        }
        return sign;
      });
    });
    
    // Save all deleted signs to Supabase
    if (signsToDelete.length > 0) {
      Promise.all(signsToDelete.map(sign => saveSignToSupabase(sign))).then(results => {
        const failures = results.filter(success => !success).length;
        if (failures > 0) {
          console.error(`❌ Error saving ${failures} deleted signs to Supabase`);
          toast.error('Fout bij verwijderen in database');
        }
      });
    }
    
    // Clear work assignments when trash is emptied
    clearWorkAssignments();
  };

  const deleteSign = (id: string) => {
    console.log('❌ Permanently deleting sign:', id);
    let deletedSign: SignData | null = null;
    
    setAllSigns(prevSigns => {
      return prevSigns.map(sign => {
        if (sign.id === id) {
          deletedSign = {
            ...sign,
            status: 'deleted' as SignStatus,
            updatedAt: new Date().toISOString(),
            statusHistory: [
              ...sign.statusHistory,
              { status: 'deleted', date: new Date().toISOString() }
            ]
          };
          return deletedSign;
        }
        return sign;
      });
    });
    
    // Save to Supabase immediately
    if (deletedSign) {
      saveSignToSupabase(deletedSign).then(success => {
        if (!success) {
          console.error('❌ Error saving deleted sign to Supabase');
          toast.error('Fout bij permanent verwijderen in database');
        }
      });
    }
    
    // Clear work assignments when signs are deleted
    clearWorkAssignments();
  };

  const getSigns = (status?: SignStatus, companyName?: string, search?: string) => {
    const visibleSigns = getVisibleSigns();
    
    return visibleSigns.filter(sign => {
      let match = true;
      
      if (status && sign.status !== status) {
        match = false;
      }
      
      if (companyName && sign.companyName !== companyName) {
        match = false;
      }
      
      if (search) {
        const searchLower = search.toLowerCase();
        const addressMatch = sign.address.toLowerCase().includes(searchLower);
        const companyMatch = sign.companyName.toLowerCase().includes(searchLower);
        
        if (!addressMatch && !companyMatch) {
          match = false;
        }
      }
      
      return match;
    });
  };

  const getSignById = (id: string) => {
    // Employees need access to signs assigned to them, regardless of who created them
    return allSigns.find(sign => sign.id === id);
  };

  const getAllSigns = () => {
    return getVisibleSigns(); // For general admin access
  };

  const value = {
    signs: getVisibleSigns(),
    companies,
    addSign,
    updateSign,
    updateSignStatus,
    updateSoldStatus,
    deleteSign,
    getSigns,
    getSignById,
    markSendToTrash,
    restoreFromTrash,
    emptyTrash,
    trashedSigns: getFilteredTrashedSigns(),
    getAllSigns,
    getVisibleSigns,
    getAllSignsIncludingHidden,
    allSigns
  };

  return (
    <SignsContext.Provider value={value}>
      {children}
    </SignsContext.Provider>
  );
}

export function useSigns() {
  const context = useContext(SignsContext);
  if (context === undefined) {
    throw new Error('useSigns must be used within a SignsProvider');
  }
  return context;
}