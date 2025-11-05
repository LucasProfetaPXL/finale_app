import { supabase, testSupabaseConnection } from '../lib/supabase';

export const runSupabaseConnectionTest = async () => {
  console.log('🔍 Starting comprehensive Supabase connection test...');
  
  try {
    // Test 1: Basic connection
    console.log('Test 1: Basic connection test...');
    const connectionTest = await testSupabaseConnection();
    console.log('Connection test result:', connectionTest);
    
    // Test 2: Environment variables check
    console.log('Test 2: Environment variables check...');
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
    
    console.log('Environment variables status:', {
      hasUrl: !!supabaseUrl,
      hasAnonKey: !!supabaseAnonKey,
      hasServiceRole: !!serviceRoleKey,
      urlFormat: supabaseUrl ? 'Valid URL format' : 'Missing or invalid',
      urlValue: supabaseUrl || 'NOT SET'
    });
    
    // Test 3: Database schema check
    console.log('Test 3: Database schema check...');
    try {
      // Try to query each table directly to check if it exists
      const tablesToCheck = ['users', 'signs', 'billing_details', 'invoices', 'images'];
      const existingTables = [];
      
      for (const tableName of tablesToCheck) {
        try {
          const { error } = await supabase
            .from(tableName)
            .select('*')
            .limit(1);
          
          if (!error) {
            existingTables.push(tableName);
          }
        } catch (tableError) {
          // Table doesn't exist or is not accessible
          console.log(`Table ${tableName} not accessible:`, tableError);
        }
      }
      
      console.log('Database tables found:', existingTables);
    } catch (schemaError) {
      console.error('Schema check failed:', schemaError);
    }
    
    // Test 4: Storage bucket check
    console.log('Test 4: Storage bucket check...');
    try {
      const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
      
      if (bucketsError) {
        console.error('Storage buckets error:', bucketsError);
      } else {
        console.log('Storage buckets:', buckets?.map(b => b.name) || []);
        const imagesBucket = buckets?.find(b => b.name === 'images');
        console.log('Images bucket found:', !!imagesBucket);
        console.log('Images bucket config:', imagesBucket);
      }
    } catch (storageError) {
      console.error('Storage check failed:', storageError);
    }
    
    // Test 5: Authentication check
    console.log('Test 5: Authentication check...');
    try {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('Session check error:', sessionError);
      } else {
        console.log('Current session:', session?.session ? 'Active session found' : 'No active session');
      }
    } catch (authError) {
      console.error('Auth check failed:', authError);
    }
    
    // Test 6: Simple query test
    console.log('Test 6: Simple query test...');
    try {
      const { data, error } = await supabase
        .from('users')
        .select('count')
        .limit(1);
      
      if (error) {
        console.error('Query test error:', error);
        console.log('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
      } else {
        console.log('Query test successful:', data);
      }
    } catch (queryError) {
      console.error('Query test failed:', queryError);
    }
    
    return {
      success: connectionTest,
      hasCredentials: !!(supabaseUrl && supabaseAnonKey),
      url: supabaseUrl,
      timestamp: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('❌ Comprehensive test failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    };
  }
};

// Auto-run test when this module is imported
runSupabaseConnectionTest().then(result => {
  console.log('🏁 Supabase connection test completed:', result);
}).catch(error => {
  console.error('🚨 Connection test crashed:', error);
});