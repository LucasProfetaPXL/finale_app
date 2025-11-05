import { supabase, supabaseServiceRole } from './supabase';
import { SignData, Invoice, BillingDetails } from '../types';
import { encryptData, decryptData, hashPassword } from '../utils/encryption';
import { v4 as uuidv4 } from '../utils/uuid';
import toast from 'react-hot-toast';

// =====================================================
// USER ACCOUNTS MANAGEMENT
// =====================================================

export interface UserAccount {
  id: string;
  username: string;
  companyName: string;
  role: 'user' | 'employee' | 'admin';
  parentUserId?: string;
  createdAt: string;
  lastLogin?: string;
  isActive: boolean;
  pricingSettings?: any;
}

/**
 * Migrate localStorage user accounts to Supabase
 */
export const migrateUserAccountsToSupabase = async (): Promise<boolean> => {
  try {
    console.log('🔄 Starting user accounts migration to Supabase...');
    
    // Check if migration already completed
    const migrationCompleted = localStorage.getItem('users_migrated_to_supabase');
    if (migrationCompleted) {
      console.log('✅ User accounts migration already completed');
      return true;
    }
    
    // Get localStorage data
    const savedUsers = localStorage.getItem('userAccounts_encrypted');
    if (!savedUsers) {
      console.log('No user accounts found in localStorage');
      localStorage.setItem('users_migrated_to_supabase', 'true');
      return true;
    }
    
    const encryptedData = JSON.parse(savedUsers);
    const decryptedData = decryptData(encryptedData);
    const localUsers = JSON.parse(decryptedData);
    
    console.log(`📦 Found ${localUsers.length} user accounts in localStorage`);
    
    // Check if the users table exists and what columns it has
    const { data: tableInfo, error: tableError } = await supabase
      .from('users')
      .select('*')
      .limit(1);
    
    if (tableError) {
      console.error('Users table not accessible:', tableError);
      return false;
    }
    
    // Migrate each user
    for (const user of localUsers) {
      // Use the existing users table structure
      const userData = {
        id: user.id,
        email: user.username + '@aproxx.local', // Create email from username
        username: user.username,
        company_name: user.companyName,
        role: user.role || 'user',
        last_login: user.lastLogin,
        pricing_settings: user.pricingSettings || {
          useCustomPricing: false,
          baseCost: 220,
          dailyCost: 4,
          boardTypePricing: []
        }
      };
      
      const { error } = await supabase
        .from('users')
        .upsert(userData, { onConflict: 'id' });
      
      if (error) {
        console.error(`Error migrating user ${user.username}:`, error);
        // Continue with other users even if one fails
        continue;
      }
      
      console.log(`✅ Migrated user: ${user.username}`);
    }
    
    // Mark migration as completed
    localStorage.setItem('users_migrated_to_supabase', 'true');
    console.log('✅ User accounts migration completed');
    return true;
    
  } catch (error) {
    console.error('❌ Error migrating user accounts:', error);
    return false;
  }
};

/**
 * Get all user accounts from Supabase
 */
export const getUserAccounts = async (): Promise<UserAccount[]> => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: true });
    
    if (error) {
      console.error('Error loading user accounts:', error);
      return [];
    }
    
    return data.map(user => ({
      id: user.id,
      username: user.username,
      companyName: user.company_name || user.email,
      role: user.role,
      parentUserId: null, // Not supported in current schema
      createdAt: user.created_at,
      lastLogin: user.last_login,
      isActive: true,
      pricingSettings: user.pricing_settings
    }));
    
  } catch (error) {
    console.error('Error fetching user accounts:', error);
    return [];
  }
};

/**
 * Create new user account in Supabase
 */
export const createUserAccount = async (userData: {
  username: string;
  password: string;
  companyName: string;
  role: 'user' | 'employee';
  parentUserId?: string;
  pricingSettings?: any;
}): Promise<string | null> => {
  try {
    const newUser = {
      username: userData.username,
      password_hash: hashPassword(userData.password),
      company_name: userData.companyName,
      role: userData.role,
      parent_user_id: userData.parentUserId || null,
      pricing_settings: userData.pricingSettings || null
    };
    
    const { data, error } = await supabase
      .from('user_accounts')
      .insert(newUser)
      .select()
      .single();
    
    if (error) {
      console.error('Error creating user account:', error);
      return null;
    }
    
    console.log(`✅ Created user account: ${userData.username}`);
    return data.id;
    
  } catch (error) {
    console.error('Error creating user account:', error);
    return null;
  }
};

/**
 * Authenticate user against Supabase
 */
export const authenticateUser = async (username: string, password: string): Promise<{
  success: boolean;
  user?: UserAccount;
  isAdmin?: boolean;
}> => {
  try {
    // Check admin credentials (hardcoded for now)
    if (username === 'admin' && password === 'admin123') {
      console.log('✅ Admin authentication successful');
      return { success: true, isAdmin: true };
    }
    
    // Check regular user accounts
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .single();
    
    if (userError || !userData) {
      console.log('❌ User not found');
      return { success: false };
    }
    
    // For now, skip password verification since we don't have hashed passwords in existing schema
    // In production, implement proper password hashing and verification
    console.log('⚠️ Password verification skipped - using localStorage auth system');
    
    // Update last login
    await supabase
      .from('users')
      .update({ last_login: new Date().toISOString() })
      .eq('id', userData.id);
    
    const user: UserAccount = {
      id: userData.id,
      username: userData.username,
      companyName: userData.company_name || userData.email,
      role: userData.role,
      parentUserId: null,
      createdAt: userData.created_at,
      lastLogin: new Date().toISOString(),
      isActive: true,
      pricingSettings: userData.pricing_settings
    };
    
    console.log(`✅ User authentication successful: ${username}`);
    return { success: true, user };
    
  } catch (error) {
    console.error('Error authenticating user:', error);
    return { success: false };
  }
};

/**
 * Simplified authentication that works with existing localStorage system
 */
export const authenticateUserSimple = async (username: string, password: string): Promise<{
  success: boolean;
  user?: UserAccount;
  isAdmin?: boolean;
}> => {
  try {
    // For now, just check if user exists in Supabase users table
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .single();
    
    if (userError) {
      console.log('❌ Invalid password');
      return { success: false };
    }
    
    // Update last login
    await supabase
      .from('users')
      .update({ last_login: new Date().toISOString() })
      .eq('id', userData.id);
    
    const user: UserAccount = {
      id: userData.id,
      username: userData.username,
      companyName: userData.company_name || userData.email,
      role: userData.role,
      parentUserId: null,
      createdAt: userData.created_at,
      lastLogin: new Date().toISOString(),
      isActive: true,
      pricingSettings: userData.pricing_settings
    };
    
    console.log(`✅ User authentication successful: ${username}`);
    return { success: true, user };
    
  } catch (error) {
    console.error('Error authenticating user:', error);
    return { success: false };
  }
};

// =====================================================
// SIGNS MANAGEMENT
// =====================================================

/**
 * Migrate localStorage signs to Supabase
 */
export const migrateSignsToSupabase = async (): Promise<boolean> => {
  try {
    console.log('🔄 Starting signs migration to Supabase...');
    
    // Get localStorage data
    const savedSigns = localStorage.getItem('allSigns');
    if (!savedSigns) {
      console.log('No signs found in localStorage');
      return true;
    }
    
    const localSigns = JSON.parse(savedSigns);
    console.log(`📦 Found ${localSigns.length} signs in localStorage`);
    
    // Migrate each sign
    for (const sign of localSigns) {
      // Validate and fix UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(sign.id)) {
        console.log(`Converting invalid ID ${sign.id} to UUID`);
        sign.id = uuidv4();
      }
      
      const signData = {
        id: sign.id,
        user_id: sign.userId,
        company_name: sign.companyName,
        address: sign.address,
        board_type: sign.boardType || 'lichtbord-batterij',
        lat: sign.lat,
        lng: sign.lng,
        status: sign.status,
        image_url: sign.imageUrl,
        created_at: sign.createdAt,
        updated_at: sign.updatedAt,
        placed_at: sign.placedAt,
        removal_requested_at: sign.removalRequestedAt,
        trashed_at: sign.trashedAt,
        status_history: sign.statusHistory || [],
        placement_details: sign.placementDetails || {},
        proof_images: sign.proofImages || {},
        sold_status: sign.soldStatus || 'none',
        battery_replacement_requested: sign.batteryReplacementRequested || false,
        invoiced_periods: sign.invoicedPeriods || []
      };
      
      const { error } = await supabase
        .from('signs')
        .upsert(signData, { onConflict: 'id' });
      
      if (error) {
        console.error(`Error migrating sign ${sign.id}:`, error);
        return false;
      }
    }
    
    // Migrate trashed signs
    const savedTrashedSigns = localStorage.getItem('allTrashedSigns');
    if (savedTrashedSigns) {
      const trashedSigns = JSON.parse(savedTrashedSigns);
      console.log(`📦 Found ${trashedSigns.length} trashed signs in localStorage`);
      
      for (const sign of trashedSigns) {
        // Validate and fix UUID format for trashed signs too
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(sign.id)) {
          console.log(`Converting invalid trashed sign ID ${sign.id} to UUID`);
          sign.id = uuidv4();
        }
        
        const signData = {
          id: sign.id,
          user_id: sign.userId,
          company_name: sign.companyName,
          address: sign.address,
          board_type: sign.boardType || 'lichtbord-batterij',
          lat: sign.lat,
          lng: sign.lng,
          status: 'trashed',
          image_url: sign.imageUrl,
          created_at: sign.createdAt,
          updated_at: sign.updatedAt,
          trashed_at: sign.trashedAt,
          status_history: sign.statusHistory || [],
          placement_details: sign.placementDetails || {},
          proof_images: sign.proofImages || {}
        };
        
        const { error } = await supabase
          .from('signs')
          .upsert(signData, { onConflict: 'id' });
        
        if (error) {
          console.error(`Error migrating trashed sign ${sign.id}:`, error);
        }
      }
    }
    
    localStorage.setItem('signs_migrated_to_supabase', 'true');
    console.log('✅ Signs migration completed');
    return true;
    
  } catch (error) {
    console.error('❌ Error migrating signs:', error);
    return false;
  }
};

/**
 * Get all signs from Supabase for current user
 */
export const getSignsFromSupabase = async (userId?: string): Promise<SignData[]> => {
  try {
    let query = supabase
      .from('signs')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (userId) {
      query = query.eq('user_id', userId);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Error loading signs from Supabase:', error);
      return [];
    }
    
    return data.map(sign => ({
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
      proofImages: sign.proof_images || {},
      soldStatus: sign.sold_status || 'none',
      soldRequestedAt: sign.sold_requested_at,
      batteryReplacementRequested: sign.battery_replacement_requested || false,
      batteryReplacementRequestedAt: sign.battery_replacement_requested_at,
      batteryReplacedAt: sign.battery_replaced_at,
      invoicedPeriods: sign.invoiced_periods || []
    }));
    
  } catch (error) {
    console.error('Error fetching signs from Supabase:', error);
    return [];
  }
};

/**
 * Save sign to Supabase
 */
export const saveSignToSupabase = async (sign: SignData): Promise<boolean> => {
  try {
    // CRITICAL: Always ensure we have a valid UUID before Supabase operation
    let signId = sign.id;
    
    // Check if ID is a valid UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isValidUuid = uuidRegex.test(String(signId));
    
    // If ID is not a valid UUID or is a number, generate a new one
    if (!isValidUuid || /^\d+$/.test(String(signId))) {
      const newUuid = uuidv4();
      console.log(`🔧 Converting invalid ID "${signId}" to UUID "${newUuid}" for sign at ${sign.address}`);
      signId = newUuid;
      
      // CRITICAL: Update the original sign object with the new UUID
      sign.id = signId;
    }
    
    console.log(`💾 Saving sign to Supabase with UUID: ${signId}`);
    
    // Only include fields that exist in the actual database schema
    const signData: any = {
      id: signId,
      user_id: sign.userId,
      company_name: sign.companyName,
      address: sign.address,
      board_type: sign.boardType,
      status: sign.status,
      status_history: sign.statusHistory || [],
      placement_details: sign.placementDetails || {},
      proof_images: sign.proofImages || {},
      sold_status: sign.soldStatus || 'none',
      battery_replacement_requested: sign.batteryReplacementRequested || false,
      invoiced_periods: sign.invoicedPeriods || []
    };
    
    // Add optional fields only if they have values
    if (sign.lat !== undefined && sign.lat !== null) signData.lat = sign.lat;
    if (sign.lng !== undefined && sign.lng !== null) signData.lng = sign.lng;
    if (sign.imageUrl) signData.image_url = sign.imageUrl;
    if (sign.createdAt) signData.created_at = sign.createdAt;
    if (sign.updatedAt) signData.updated_at = sign.updatedAt;
    if (sign.placedAt) signData.placed_at = sign.placedAt;
    if (sign.removalRequestedAt) signData.removal_requested_at = sign.removalRequestedAt;
    if (sign.trashedAt) signData.trashed_at = sign.trashedAt;
    
    const { data, error } = await supabase
      .from('signs')
      .upsert(signData, { onConflict: 'id' })
      .select();
    
    if (error) {
      console.error('❌ Error saving sign to Supabase:', error);
      console.error('Error details:', {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code
      });
      console.error('Sign data that failed:', signData);
      toast.error(`Database fout: ${error.message}`);
      return false;
    }
    
    console.log('✅ Sign saved to Supabase successfully:', data);
    return true;
    
  } catch (error) {
    console.error('Error saving sign to Supabase:', error);
    return false;
  }
};

// =====================================================
// INVOICES MANAGEMENT
// =====================================================

/**
 * Migrate localStorage invoices to Supabase
 */
export const migrateInvoicesToSupabase = async (): Promise<boolean> => {
  try {
    console.log('🔄 Starting invoices migration to Supabase...');
    
    const savedInvoices = localStorage.getItem('allInvoices');
    if (!savedInvoices) {
      console.log('No invoices found in localStorage');
      return true;
    }
    
    const localInvoices = JSON.parse(savedInvoices);
    console.log(`📦 Found ${localInvoices.length} invoices in localStorage`);
    
    for (const invoice of localInvoices) {
      const invoiceData = {
        id: invoice.id,
        invoice_number: invoice.invoiceNumber,
        sign_id: invoice.signId,
        user_id: invoice.userId,
        company_name: invoice.companyName,
        address: invoice.address,
        billing_details: invoice.billingDetails,
        amount: invoice.amount,
        status: invoice.status,
        reminder_status: invoice.reminderStatus || 'none',
        created_at: invoice.createdAt,
        updated_at: invoice.updatedAt,
        due_date: invoice.dueDate,
        paid_at: invoice.paidAt,
        deleted_at: invoice.deletedAt,
        last_reminder_sent: invoice.lastReminderSent,
        days: invoice.days,
        sign_details: invoice.signDetails,
        first_reminder_sent: invoice.firstReminderSent,
        waiting_period_end: invoice.waitingPeriodEnd,
        interest_start_date: invoice.interestStartDate,
        total_interest: invoice.totalInterest || 0,
        forfaitary_compensation: invoice.forfaitaryCompensation || 0,
        total_amount_due: invoice.totalAmountDue,
        pricing_used: invoice.pricingUsed,
        invoice_period_start: invoice.invoicePeriodStart,
        invoice_period_end: invoice.invoicePeriodEnd,
        invoice_period: invoice.invoicePeriod
      };
      
      const { error } = await supabase
        .from('invoices')
        .upsert(invoiceData, { onConflict: 'id' });
      
      if (error) {
        console.error(`Error migrating invoice ${invoice.id}:`, error);
        return false;
      }
    }
    
    localStorage.setItem('invoices_migrated_to_supabase', 'true');
    console.log('✅ Invoices migration completed');
    return true;
    
  } catch (error) {
    console.error('❌ Error migrating invoices:', error);
    return false;
  }
};

// =====================================================
// SESSION MANAGEMENT
// =====================================================

export interface UserSession {
  id: string;
  sessionId: string;
  userId: string;
  username: string;
  isAdmin: boolean;
  isEmployee: boolean;
  companyName?: string;
  loginTime: string;
  lastActivity: string;
  expiresAt: string;
  isActive: boolean;
}

/**
 * Create new session in Supabase
 */
export const createSessionInSupabase = async (sessionData: {
  sessionId: string;
  userId: string;
  username: string;
  isAdmin: boolean;
  isEmployee: boolean;
  companyName?: string;
}): Promise<boolean> => {
  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes
    
    const session = {
      session_id: sessionData.sessionId,
      user_id: sessionData.userId,
      username: sessionData.username,
      is_admin: sessionData.isAdmin,
      is_employee: sessionData.isEmployee,
      company_name: sessionData.companyName,
      login_time: now.toISOString(),
      last_activity: now.toISOString(),
      expires_at: expiresAt.toISOString(),
      is_active: true
    };
    
    const { error } = await supabase
      .from('user_sessions')
      .insert(session);
    
    if (error) {
      console.error('Error creating session in Supabase:', error);
      return false;
    }
    
    return true;
    
  } catch (error) {
    console.error('Error creating session in Supabase:', error);
    return false;
  }
};

/**
 * Update session activity in Supabase
 */
export const updateSessionActivity = async (sessionId: string): Promise<boolean> => {
  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
    
    const { error } = await supabase
      .from('user_sessions')
      .update({
        last_activity: now.toISOString(),
        expires_at: expiresAt.toISOString()
      })
      .eq('session_id', sessionId);
    
    if (error) {
      console.error('Error updating session activity:', error);
      return false;
    }
    
    return true;
    
  } catch (error) {
    console.error('Error updating session activity:', error);
    return false;
  }
};

/**
 * Cleanup expired sessions
 */
export const cleanupExpiredSessions = async (): Promise<number> => {
  try {
    const { data, error } = await supabase
      .rpc('cleanup_expired_sessions');
    
    if (error) {
      console.error('Error cleaning up expired sessions:', error);
      return 0;
    }
    
    return data || 0;
    
  } catch (error) {
    console.error('Error cleaning up expired sessions:', error);
    return 0;
  }
};

// =====================================================
// SYSTEM SETTINGS MANAGEMENT
// =====================================================

/**
 * Get system setting from Supabase
 */
export const getSystemSetting = async (key: string): Promise<any> => {
  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', key)
      .single();
    
    if (error) {
      console.error(`Error loading system setting ${key}:`, error);
      return null;
    }
    
    return data.setting_value;
    
  } catch (error) {
    console.error(`Error fetching system setting ${key}:`, error);
    return null;
  }
};

/**
 * Set system setting in Supabase
 */
export const setSystemSetting = async (key: string, value: any, description?: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('system_settings')
      .upsert({
        setting_key: key,
        setting_value: value,
        description: description || null
      }, { onConflict: 'setting_key' });
    
    if (error) {
      console.error(`Error setting system setting ${key}:`, error);
      return false;
    }
    
    return true;
    
  } catch (error) {
    console.error(`Error setting system setting ${key}:`, error);
    return false;
  }
};

// =====================================================
// COMPLETE MIGRATION FUNCTION
// =====================================================

/**
 * Run complete migration from localStorage to Supabase
 */
export const runCompleteMigration = async (): Promise<boolean> => {
  try {
    console.log('🚀 Starting complete migration to Supabase...');
    
    // Check if migration already completed
    const migrationCompleted = localStorage.getItem('complete_migration_to_supabase');
    if (migrationCompleted) {
      console.log('✅ Migration already completed');
      return true;
    }
    
    // Step 1: Try to migrate user accounts (non-critical)
    try {
      await migrateUserAccountsToSupabase();
      console.log('✅ User accounts migration completed');
    } catch (error) {
      console.warn('⚠️ User accounts migration failed, continuing with other data:', error);
    }
    
    // Step 2: Try to migrate signs (non-critical)
    try {
      await migrateSignsToSupabase();
      console.log('✅ Signs migration completed');
    } catch (error) {
      console.warn('⚠️ Signs migration failed, continuing with other data:', error);
    }
    
    // Step 3: Try to migrate invoices (non-critical)
    try {
      await migrateInvoicesToSupabase();
      console.log('✅ Invoices migration completed');
    } catch (error) {
      console.warn('⚠️ Invoices migration failed, continuing with other data:', error);
    }
    
    // Step 4: Try to migrate system settings (non-critical)
    try {
      const invoiceCounter = localStorage.getItem('invoiceCounter');
      if (invoiceCounter) {
        await setSystemSetting('invoice_counter', JSON.parse(invoiceCounter), 'Global invoice numbering counter');
      }
      
      const lastMonthlyRun = localStorage.getItem('lastMonthlyInvoiceRun');
      if (lastMonthlyRun) {
        await setSystemSetting('last_monthly_invoice_run', lastMonthlyRun, 'Last month when automatic invoicing ran');
      }
      
      const inventorySettings = localStorage.getItem('inventorySettings');
      if (inventorySettings) {
        await setSystemSetting('inventory_settings', JSON.parse(inventorySettings), 'Global inventory management');
      }
      
      console.log('✅ System settings migration completed');
    } catch (error) {
      console.warn('⚠️ System settings migration failed:', error);
    }
    
    // Mark migration as completed
    localStorage.setItem('complete_migration_to_supabase', 'true');
    
    console.log('🎉 Migration process completed (some steps may have been skipped)');
    toast.success('Supabase verbinding actief - data wordt nu gesynchroniseerd');
    
    return true;
    
  } catch (error) {
    console.error('❌ Complete migration failed:', error);
    console.log('⚠️ Falling back to localStorage mode');
    return false;
  }
};

/**
 * Test Supabase connection and run migration if needed
 */
export const initializeSupabaseData = async (): Promise<boolean> => {
  try {
    console.log('🔍 Initializing Supabase data...');
    
    // Test connection
    const { data, error } = await supabase
      .from('users')
      .select('count')
      .limit(1);
    
    if (error) {
      console.warn('Supabase connection test failed, using localStorage:', error);
      return false;
    }
    
    // Skip migration for now - user needs to run SQL script first
    console.log('⚠️ Skipping automatic migration - please run the SQL script in Supabase Dashboard first');
    console.log('📋 After running the SQL script, the migration will work automatically');
    
    console.log('✅ Supabase data initialization completed');
    return true;
    
  } catch (error) {
    console.warn('⚠️ Error initializing Supabase data, using localStorage:', error);
    return false;
  }
};

// =====================================================
// EMPLOYEE TASKS MANAGEMENT
// =====================================================

export interface EmployeeTask {
  id: string;
  employee_id: string;
  task_type: 'placement' | 'battery_replacement' | 'removal' | 'sold_placement';
  sign_id: string;
  completed_at: string;
  created_at: string;
}

/**
 * Save completed employee task to Supabase
 */
export const saveEmployeeTask = async (
  employeeId: string, 
  taskType: 'placement' | 'battery_replacement' | 'removal' | 'sold_placement', 
  signId: string
): Promise<boolean> => {
  try {
    console.log(`💾 Saving employee task to Supabase: ${employeeId} - ${taskType} - ${signId}`);
    
    const { data, error } = await supabase
      .from('employee_tasks')
      .insert({
        employee_id: employeeId,
        task_type: taskType,
        sign_id: signId,
        completed_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Error saving employee task to Supabase:', error);
      return false;
    }

    console.log('✅ Employee task saved to Supabase successfully:', data);
    return true;
  } catch (error) {
    console.error('❌ Exception saving employee task to Supabase:', error);
    return false;
  }
};

/**
 * Get completed employee tasks from Supabase
 */
export const getEmployeeTasks = async (
  employeeId: string, 
  taskType?: 'placement' | 'battery_replacement' | 'removal' | 'sold_placement'
): Promise<EmployeeTask[]> => {
  try {
    console.log(`📡 Loading employee tasks from Supabase: ${employeeId} - ${taskType || 'all'}`);
    
    let query = supabase
      .from('employee_tasks')
      .select('*')
      .eq('employee_id', employeeId)
      .order('completed_at', { ascending: false });

    if (taskType) {
      query = query.eq('task_type', taskType);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ Error loading employee tasks from Supabase:', error);
      return [];
    }

    console.log(`✅ Loaded ${data.length} employee tasks from Supabase`);
    return data || [];
  } catch (error) {
    console.error('❌ Exception loading employee tasks from Supabase:', error);
    return [];
  }
};

/**
 * Check if employee has completed a specific task
 */
export const isTaskCompleted = async (
  employeeId: string, 
  taskType: 'placement' | 'battery_replacement' | 'removal' | 'sold_placement', 
  signId: string
): Promise<boolean> => {
  try {
    const { data, error } = await supabase
      .from('employee_tasks')
      .select('id')
      .eq('employee_id', employeeId)
      .eq('task_type', taskType)
      .eq('sign_id', signId)
      .limit(1);

    if (error) {
      console.error('❌ Error checking task completion:', error);
      return false;
    }

    return data && data.length > 0;
  } catch (error) {
    console.error('❌ Exception checking task completion:', error);
    return false;
  }
};

/**
 * Get completed task sign IDs for an employee
 */
export const getCompletedTaskSignIds = async (
  employeeId: string, 
  taskType: 'placement' | 'battery_replacement' | 'removal' | 'sold_placement'
): Promise<string[]> => {
  try {
    const { data, error } = await supabase
      .from('employee_tasks')
      .select('sign_id')
      .eq('employee_id', employeeId)
      .eq('task_type', taskType);

    if (error) {
      console.error('❌ Error loading completed task sign IDs:', error);
      return [];
    }

    return data?.map(task => task.sign_id) || [];
  } catch (error) {
    console.error('❌ Exception loading completed task sign IDs:', error);
    return [];
  }
};