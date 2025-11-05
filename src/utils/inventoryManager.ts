// Simplified inventory management using localStorage
import React from 'react';
import { SignData } from '../types';

export interface InventorySettings {
  totalBoards: number;
  exclusiveAllocations: Record<string, number>; // userId -> number of exclusive boards
}

const STORAGE_KEY = 'inventorySettings';

/**
 * Get current inventory settings from localStorage
 */
export const getInventorySettings = (): InventorySettings => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Ensure exclusiveAllocations is always an object
      if (!parsed.exclusiveAllocations || typeof parsed.exclusiveAllocations !== 'object') {
        parsed.exclusiveAllocations = {};
      }
      return parsed;
    }
  } catch (error) {
    console.error('Error loading inventory settings:', error);
  }
  
  // Return default settings
  return {
    totalBoards: 100,
    exclusiveAllocations: {}
  };
};

/**
 * Save inventory settings to localStorage
 */
export const saveInventorySettings = (settings: InventorySettings): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    console.log('💾 Inventory settings saved to localStorage');
  } catch (error) {
    console.error('Error saving inventory settings:', error);
  }
};

/**
 * Get user's exclusive allocation
 */
export const getUserExclusiveAllocation = (userId: string): number => {
  const settings = getInventorySettings();
  return settings.exclusiveAllocations[userId] || 0;
};

/**
 * Set user's exclusive allocation
 */
export const setUserExclusiveAllocation = (userId: string, count: number): void => {
  const settings = getInventorySettings();
  settings.exclusiveAllocations[userId] = Math.max(0, count);
  saveInventorySettings(settings);
  
  // Trigger refresh across all components
  triggerInventoryRefresh();
};

/**
 * Calculate total exclusive allocations
 */
export const getTotalExclusiveAllocations = (): number => {
  const settings = getInventorySettings();
  return Object.values(settings.exclusiveAllocations).reduce((sum, count) => sum + count, 0);
};

/**
 * Calculate shared pool size (total - exclusive allocations)
 */
export const getSharedPoolSize = (): number => {
  const settings = getInventorySettings();
  const totalExclusive = getTotalExclusiveAllocations();
  return Math.max(0, settings.totalBoards - totalExclusive);
};

/**
 * Get available boards for a user (exclusive + share of pool)
 */
export const getUserAvailableBoards = (userId: string): number => {
  const exclusiveAllocation = getUserExclusiveAllocation(userId);
  
  // If user has exclusive allocation, they only get that amount
  if (exclusiveAllocation > 0) {
    return exclusiveAllocation;
  }
  
  // Otherwise, user has access to the shared pool
  return getSharedPoolSize();
};

/**
 * Update total boards in system
 */
export const setTotalBoards = (total: number): void => {
  const settings = getInventorySettings();
  const totalExclusive = getTotalExclusiveAllocations();
  
  if (total < totalExclusive) {
    throw new Error(`Totaal aantal borden kan niet lager zijn dan exclusieve toewijzingen (${totalExclusive}).`);
  }
  
  settings.totalBoards = Math.max(0, total);
  saveInventorySettings(settings);
  
  // Trigger refresh across all components
  triggerInventoryRefresh();
};

/**
 * Calculate boards in use from signs data
 */
export const calculateBoardsInUse = (userId?: string): number => {
  try {
    const allSigns = JSON.parse(localStorage.getItem('allSigns') || '[]');
    console.log(`📊 Calculating boards in use from ${allSigns.length} total signs${userId ? ` for user ${userId}` : ''}`);
    
    const activeSigns = allSigns.filter((sign: SignData) => {
      // Count boards that are confirmed or placed, but not removed
      const isActive = (sign.status === 'placed' || sign.status === 'confirmed') && 
             sign.status !== 'removed' && 
             sign.status !== 'trashed' && 
             sign.status !== 'deleted';
      
      if (userId) {
        return isActive && sign.userId === userId;
      }
      return isActive;
    });
    
    console.log(`📊 Found ${activeSigns.length} active signs${userId ? ` for user ${userId}` : ''}`);
    
    return activeSigns.length;
  } catch (error) {
    console.error('Error calculating boards in use:', error);
    return 0;
  }
};

/**
 * Check if user can place a new board
 */
export const canUserPlaceBoard = (userId: string): boolean => {
  const availableBoards = getUserAvailableBoards(userId);
  const boardsInUse = calculateBoardsInUse(userId);
  
  return boardsInUse < availableBoards;
};

/**
 * Get inventory summary for admin dashboard
 */
export const getInventorySummary = () => {
  const settings = getInventorySettings();
  const totalInUse = calculateBoardsInUse();
  const totalExclusiveAllocations = getTotalExclusiveAllocations();
  const sharedPoolSize = getSharedPoolSize();
  
  // Calculate shared pool usage (users without exclusive allocations)
  const allSigns = JSON.parse(localStorage.getItem('allSigns') || '[]');
  const activeSigns = allSigns.filter((sign: SignData) => {
    // Count boards that are confirmed or placed, but not removed
    return (sign.status === 'placed' || sign.status === 'confirmed' || sign.status === 'pending') && 
           sign.status !== 'removed' && 
           sign.status !== 'trashed' && 
           sign.status !== 'deleted';
  });
  
  const usersWithExclusiveAccess = Object.keys(settings.exclusiveAllocations).filter(
    userId => settings.exclusiveAllocations[userId] > 0
  );
  
  const sharedPoolInUse = activeSigns.filter((sign: SignData) => 
    !usersWithExclusiveAccess.includes(sign.userId || '')
  ).length;

  return {
    totalBoards: settings.totalBoards,
    totalInUse,
    totalAvailable: settings.totalBoards - totalInUse,
    totalExclusiveAllocations,
    sharedPoolSize,
    sharedPoolInUse
  };
};

/**
 * Trigger inventory refresh across all components
 */
export const triggerInventoryRefresh = (): void => {
  // Dispatch a custom event that components can listen to
  window.dispatchEvent(new CustomEvent('inventoryUpdated', {
    detail: { timestamp: Date.now() }
  }));
  console.log('📢 Inventory refresh triggered');
  
  // Also trigger a general refresh event for all components
  window.dispatchEvent(new CustomEvent('dataUpdated', {
    detail: { type: 'inventory', timestamp: Date.now() }
  }));
};

/**
 * Hook to listen for inventory updates
 */
export const useInventoryRefresh = (callback: () => void): void => {
  React.useEffect(() => {
    const handleInventoryUpdate = () => {
      console.log('🔄 Inventory update received, refreshing...');
      callback();
    };
    
    const handleDataUpdate = (event: any) => {
      if (event.detail?.type === 'inventory') {
        console.log('🔄 Data update received (inventory), refreshing...');
        callback();
      }
    };

    window.addEventListener('inventoryUpdated', handleInventoryUpdate);
    window.addEventListener('dataUpdated', handleDataUpdate);
    
    return () => {
      window.removeEventListener('inventoryUpdated', handleInventoryUpdate);
      window.removeEventListener('dataUpdated', handleDataUpdate);
    };
  }, [callback]);
};
// Export alias for compatibility
export const getInventorySettingsLocal = getInventorySettings;
export const getTotalExclusiveAllocationsLocal = getTotalExclusiveAllocations;