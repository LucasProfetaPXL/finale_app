import { supabase, supabaseServiceRole } from './supabase';
import toast from 'react-hot-toast';

export interface InventorySettings {
  id: string;
  totalBoards: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserAllocation {
  id: string;
  userId: string;
  exclusiveAllocation: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Get current inventory settings from Supabase
 */
export const getInventorySettings = async (): Promise<InventorySettings | null> => {
  try {
    const { data, error } = await supabase
      .from('inventory_settings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error loading inventory settings:', error);
      return null;
    }

    if (!data) {
      console.log('No inventory settings found');
      return null;
    }

    return {
      id: data.id,
      totalBoards: data.total_boards,
      createdAt: data.created_at,
      updatedAt: data.updated_at
    };
  } catch (error) {
    console.error('Error fetching inventory settings:', error);
    return null;
  }
};

/**
 * Update inventory settings in Supabase
 */
export const updateInventorySettings = async (totalBoards: number): Promise<boolean> => {
  try {
    // Use service role client for admin operations to bypass RLS
    const adminClient = supabaseServiceRole || supabase;
    
    // Get current settings
    const currentSettings = await getInventorySettings();
    
    if (currentSettings) {
      // Update existing settings
      const { error } = await adminClient
        .from('inventory_settings')
        .update({ total_boards: totalBoards })
        .eq('id', currentSettings.id);

      if (error) {
        console.error('Error updating inventory settings:', error);
        toast.error('Fout bij bijwerken voorraad instellingen');
        return false;
      }
    } else {
      // Create new settings
      const { error } = await adminClient
        .from('inventory_settings')
        .insert({ total_boards: totalBoards });

      if (error) {
        console.error('Error creating inventory settings:', error);
        toast.error('Fout bij aanmaken voorraad instellingen');
        return false;
      }
    }

    console.log('✅ Inventory settings updated successfully');
    return true;
  } catch (error) {
    console.error('Error updating inventory settings:', error);
    toast.error('Fout bij bijwerken voorraad instellingen');
    return false;
  }
};

/**
 * Get user allocation from Supabase
 */
export const getUserAllocation = async (userId: string): Promise<UserAllocation | null> => {
  try {
    const { data, error } = await supabase
      .from('user_allocations')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No allocation found - return null
        return null;
      }
      console.error('Error loading user allocation:', error);
      return null;
    }

    return {
      id: data.id,
      userId: data.user_id,
      exclusiveAllocation: data.exclusive_allocation,
      createdAt: data.created_at,
      updatedAt: data.updated_at
    };
  } catch (error) {
    console.error('Error fetching user allocation:', error);
    return null;
  }
};

/**
 * Set user's exclusive allocation in Supabase
 */
export const setUserAllocation = async (userId: string, exclusiveAllocation: number): Promise<boolean> => {
  try {
    // Use service role client for admin operations to bypass RLS
    const adminClient = supabaseServiceRole || supabase;
    
    // Check if allocation already exists
    const existingAllocation = await getUserAllocation(userId);
    
    if (existingAllocation) {
      // Update existing allocation
      const { error } = await adminClient
        .from('user_allocations')
        .update({ exclusive_allocation: exclusiveAllocation })
        .eq('user_id', userId);

      if (error) {
        console.error('Error updating user allocation:', error);
        toast.error('Fout bij bijwerken gebruiker toewijzing');
        return false;
      }
    } else {
      // Create new allocation
      const { error } = await adminClient
        .from('user_allocations')
        .insert({ 
          user_id: userId, 
          exclusive_allocation: exclusiveAllocation 
        });

      if (error) {
        console.error('Error creating user allocation:', error);
        toast.error('Fout bij aanmaken gebruiker toewijzing');
        return false;
      }
    }

    console.log(`✅ User allocation updated: ${userId} -> ${exclusiveAllocation} boards`);
    return true;
  } catch (error) {
    console.error('Error setting user allocation:', error);
    toast.error('Fout bij instellen gebruiker toewijzing');
    return false;
  }
};

/**
 * Get all user allocations from Supabase
 */
export const getAllUserAllocations = async (): Promise<UserAllocation[]> => {
  try {
    const { data, error } = await supabase
      .from('user_allocations')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error loading all user allocations:', error);
      return [];
    }

    return data.map(item => ({
      id: item.id,
      userId: item.user_id,
      exclusiveAllocation: item.exclusive_allocation,
      createdAt: item.created_at,
      updatedAt: item.updated_at
    }));
  } catch (error) {
    console.error('Error fetching all user allocations:', error);
    return [];
  }
};

/**
 * Calculate total exclusive allocations
 */
export const getTotalExclusiveAllocations = async (): Promise<number> => {
  try {
    const allocations = await getAllUserAllocations();
    return allocations.reduce((sum, allocation) => sum + allocation.exclusiveAllocation, 0);
  } catch (error) {
    console.error('Error calculating total exclusive allocations:', error);
    return 0;
  }
};

/**
 * Calculate shared pool size (total - exclusive allocations)
 */
export const getSharedPoolSize = async (): Promise<number> => {
  try {
    const settings = await getInventorySettings();
    const totalExclusive = await getTotalExclusiveAllocations();
    
    if (!settings) return 0;
    
    return Math.max(0, settings.totalBoards - totalExclusive);
  } catch (error) {
    console.error('Error calculating shared pool size:', error);
    return 0;
  }
};

/**
 * Get available boards for a user (exclusive + share of pool)
 */
export const getUserAvailableBoards = async (userId: string): Promise<number> => {
  try {
    const allocation = await getUserAllocation(userId);
    const exclusiveAllocation = allocation?.exclusiveAllocation || 0;
    
    // If user has exclusive allocation, they only get that amount
    if (exclusiveAllocation > 0) {
      return exclusiveAllocation;
    }
    
    // Otherwise, user has access to the shared pool
    return await getSharedPoolSize();
  } catch (error) {
    console.error('Error getting user available boards:', error);
    return 0;
  }
};

/**
 * Calculate boards in use by counting active signs from Supabase
 */
export const calculateBoardsInUse = async (userId?: string): Promise<number> => {
  try {
    let query = supabase
      .from('signs')
      .select('user_id', { count: 'exact' })
      .in('status', ['placed', 'confirmed']);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { count, error } = await query;

    if (error) {
      console.error('Error calculating boards in use:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('Error calculating boards in use:', error);
    return 0;
  }
};

/**
 * Check if user can place a new board
 */
export const canUserPlaceBoard = async (userId: string): Promise<boolean> => {
  try {
    const availableBoards = await getUserAvailableBoards(userId);
    const boardsInUse = await calculateBoardsInUse(userId);
    
    return boardsInUse < availableBoards;
  } catch (error) {
    console.error('Error checking if user can place board:', error);
    return false;
  }
};

/**
 * Get inventory summary for admin dashboard
 */
export const getInventorySummary = async (): Promise<{
  totalBoards: number;
  totalInUse: number;
  totalAvailable: number;
  totalExclusiveAllocations: number;
  sharedPoolSize: number;
  sharedPoolInUse: number;
  userBreakdown: Array<{
    userId: string;
    exclusiveAllocation: number;
    inUse: number;
    available: number;
    hasExclusiveAccess: boolean;
  }>;
}> => {
  try {
    const settings = await getInventorySettings();
    const allocations = await getAllUserAllocations();
    const totalInUse = await calculateBoardsInUse();
    
    if (!settings) {
      return {
        totalBoards: 0,
        totalInUse: 0,
        totalAvailable: 0,
        totalExclusiveAllocations: 0,
        sharedPoolSize: 0,
        sharedPoolInUse: 0,
        userBreakdown: []
      };
    }

    const totalExclusiveAllocations = allocations.reduce((sum, alloc) => sum + alloc.exclusiveAllocation, 0);
    const sharedPoolSize = Math.max(0, settings.totalBoards - totalExclusiveAllocations);
    
    // Calculate shared pool usage (users without exclusive allocations)
    const { data: sharedPoolUsers, error } = await supabase
      .from('signs')
      .select('user_id', { count: 'exact' })
      .in('status', ['placed', 'confirmed'])
      .not('user_id', 'in', `(${allocations.filter(a => a.exclusiveAllocation > 0).map(a => a.userId).join(',')})`);

    const sharedPoolInUse = sharedPoolUsers ? (sharedPoolUsers as any).count || 0 : 0;

    // Create user breakdown
    const userBreakdown = await Promise.all(
      allocations.map(async (allocation) => {
        const userInUse = await calculateBoardsInUse(allocation.userId);
        const hasExclusiveAccess = allocation.exclusiveAllocation > 0;
        
        let available = 0;
        if (hasExclusiveAccess) {
          available = allocation.exclusiveAllocation - userInUse;
        } else {
          available = sharedPoolSize - sharedPoolInUse;
        }

        return {
          userId: allocation.userId,
          exclusiveAllocation: allocation.exclusiveAllocation,
          inUse: userInUse,
          available: Math.max(0, available),
          hasExclusiveAccess
        };
      })
    );

    return {
      totalBoards: settings.totalBoards,
      totalInUse,
      totalAvailable: settings.totalBoards - totalInUse,
      totalExclusiveAllocations,
      sharedPoolSize,
      sharedPoolInUse,
      userBreakdown
    };
  } catch (error) {
    console.error('Error getting inventory summary:', error);
    return {
      totalBoards: 0,
      totalInUse: 0,
      totalAvailable: 0,
      totalExclusiveAllocations: 0,
      sharedPoolSize: 0,
      sharedPoolInUse: 0,
      userBreakdown: []
    };
  }
};

/**
 * Migrate existing localStorage inventory data to Supabase (one-time migration)
 */
export const migrateLocalInventoryToSupabase = async (): Promise<boolean> => {
  try {
    console.log('🔄 Starting inventory migration from localStorage to Supabase...');
    
    // Check if user is admin before attempting migration
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.log('No authenticated user, skipping migration');
      return true;
    }

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (userError || userData?.role !== 'admin') {
      console.log('User is not admin, skipping migration');
      // Mark migration as completed for non-admin users
      localStorage.setItem('inventory_migrated_to_supabase', 'true');
      return true;
    }

    // Check if migration has already been done
    const migrationKey = 'inventory_migrated_to_supabase';
    const alreadyMigrated = localStorage.getItem(migrationKey);
    
    if (alreadyMigrated) {
      console.log('✅ Inventory migration already completed');
      return true;
    }

    // Get existing localStorage data
    const localInventorySettings = localStorage.getItem('inventorySettings');
    
    if (localInventorySettings) {
      try {
        const localData = JSON.parse(localInventorySettings);
        console.log('📦 Found local inventory data:', localData);
        
        // Migrate total boards
        if (localData.totalBoards) {
          await updateInventorySettings(localData.totalBoards);
          console.log(`✅ Migrated total boards: ${localData.totalBoards}`);
        }
        
        // Migrate exclusive allocations
        if (localData.exclusiveAllocations) {
          for (const [userId, allocation] of Object.entries(localData.exclusiveAllocations)) {
            await setUserAllocation(userId, allocation as number);
            console.log(`✅ Migrated allocation for user ${userId}: ${allocation} boards`);
          }
        }
        
        // Mark migration as completed
        localStorage.setItem(migrationKey, 'true');
        console.log('✅ Inventory migration completed successfully');
        
        // Optionally remove old localStorage data
        localStorage.removeItem('inventorySettings');
        console.log('🗑️ Removed old localStorage inventory data');
        
        toast.success('Voorraadgegevens succesvol gemigreerd naar Supabase');
        return true;
      } catch (parseError) {
        console.error('Error parsing local inventory data:', parseError);
      }
    } else {
      console.log('ℹ️ No local inventory data found to migrate');
      // Mark migration as completed even if no data to migrate
      localStorage.setItem(migrationKey, 'true');
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('❌ Error during inventory migration:', error);
    toast.error('Fout bij migreren voorraadgegevens');
    return false;
  }
};