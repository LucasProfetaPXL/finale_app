import { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import LoginPage from './components/auth/LoginPage';
import AdminDashboard from './components/admin/AdminDashboard';
import UserDashboard from './components/user/UserDashboard';
import EmployeeDashboard from './components/employee/EmployeeDashboard';
import { AuthProvider } from './context/AuthContext';
import { SignsProvider } from './context/SignsContext';
import { InvoiceProvider } from './context/InvoiceContext';
import { useInvoices } from './context/InvoiceContext';
import { supabase } from './lib/supabase';
import { testLocalStorage } from './utils/storageUtils';
import { clearAllApplicationData } from './utils/storageUtils';
import { 
  createSession, 
  destroySession, 
  getCurrentSession, 
  isSessionValid,
  initializeSessionManagement,
  cleanupSessionManagement 
} from './utils/sessionManager';
import './App.css';

// Import and run Supabase connection test
import './utils/supabaseConnectionTest';

interface UserAccount {
  id: string;
  companyName?: string;
  username: string;
  createdAt?: string;
  lastLogin?: string;
  role?: 'user' | 'employee' | 'admin';
  parentUserId?: string;
}

const LAST_MONTHLY_INVOICE_RUN_KEY = 'lastMonthlyInvoiceRun';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEmployee, setIsEmployee] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Monthly invoicing component
  const MonthlyInvoiceProcessor = () => {
    const { generateMonthlyInvoiceForUser } = useInvoices();
    
    useEffect(() => {
      const runMonthlyInvoicing = async () => {
        try {
          const now = new Date();
          const today = now.getDate();
          
          // Only run on the first day of the month
          if (today !== 1) {
            return;
          }
          
          // Check if we already ran invoicing for this month
          const lastRunDate = localStorage.getItem(LAST_MONTHLY_INVOICE_RUN_KEY);
          const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          
          if (lastRunDate === currentMonthKey) {
            console.log('📅 Monthly invoicing already completed for this month');
            return;
          }
          
          console.log('🚀 Starting automatic monthly invoicing...');
          
          // Calculate previous month period
          const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const periodStart = new Date(previousMonth.getFullYear(), previousMonth.getMonth(), 1);
          const periodEnd = new Date(previousMonth.getFullYear(), previousMonth.getMonth() + 1, 0); // Last day of previous month
          
          console.log(`📊 Invoicing period: ${periodStart.toISOString()} to ${periodEnd.toISOString()}`);
          
          // Get all user accounts from Supabase (excluding employees and admin)
          const { data: users, error } = await supabase
            .from('users')
            .select('*')
            .eq('role', 'user');
          
          if (error || !users) {
            console.log('No users found for monthly invoicing');
            return;
          }
          
          console.log(`👥 Found ${users.length} users for monthly invoicing`);
          
          let invoicesGenerated = 0;
          
          // Generate monthly invoices for each user
          for (const user of users) {
            try {
              const invoiceId = await generateMonthlyInvoiceForUser(user.id, periodStart, periodEnd);
              if (invoiceId) {
                invoicesGenerated++;
                console.log(`✅ Generated monthly invoice for ${user.company_name}: ${invoiceId}`);
              }
            } catch (error) {
              console.error(`❌ Error generating invoice for user ${user.company_name}:`, error);
            }
          }
          
          // Mark this month as completed
          localStorage.setItem(LAST_MONTHLY_INVOICE_RUN_KEY, currentMonthKey);
          
          if (invoicesGenerated > 0) {
            toast.success(`🎉 Automatische maandelijkse facturatie voltooid: ${invoicesGenerated} facturen gegenereerd`);
            console.log(`🎉 Monthly invoicing completed: ${invoicesGenerated} invoices generated`);
          } else {
            console.log('📋 No invoices generated - no eligible signs found');
          }
          
        } catch (error) {
          console.error('❌ Error during monthly invoicing:', error);
          toast.error('Fout bij automatische maandelijkse facturatie');
        }
      };
      
      // Run with a delay to ensure all contexts are loaded
      const timer = setTimeout(runMonthlyInvoicing, 3000);
      
      return () => clearTimeout(timer);
    }, [generateMonthlyInvoiceForUser]);
    
    return null;
  };

  // Test localStorage availability on component mount
  useEffect(() => {
    const storageAvailable = testLocalStorage();
    if (!storageAvailable) {
      console.error('⚠️ localStorage is not available! Data persistence will not work.');
      toast.error('Waarschuwing: Lokale opslag is niet beschikbaar. Gegevens worden niet bewaard tussen sessies.', {
        duration: 6000,
      });
    }
  }, []);

  // Initialize app ONLY ONCE on app start
  useEffect(() => {
    if (!isInitialized) {
      console.log('🚀 App initializing for the first time...');
      initializeSessionManagement();
      checkExistingLogin();
      setIsInitialized(true);
    }
    
    // Cleanup on unmount
    return () => {
      cleanupSessionManagement();
    };
  }, [isInitialized]);


  // Check if user is already logged in
  const checkExistingLogin = () => {
    const session = getCurrentSession();
    if (session && isSessionValid(session)) { 
      try {
        console.log(`✅ Resuming valid session for ${session.username}`);
        setIsAuthenticated(true);
        setIsAdmin(session.isAdmin || false);
        setIsEmployee(session.isEmployee || false);
        setCurrentUser(session.isAdmin ? null : {
          id: session.userId,
          username: session.username,
          companyName: session.companyName || '',
          createdAt: session.createdAt || new Date().toISOString(),
          lastLogin: new Date().toISOString(),
          role: session.role || 'user'
        });
      } catch (error) {
        console.error('Error resuming session:', error);
        destroySession(false);
      }
    } else if (session) {
      console.log('⏰ Existing session expired');
      destroySession(false);
    }
  };


  const handleLogin = async (username: string, password: string): Promise<boolean> => {
    console.log(`🔑 Login attempt for user: ${username}`);
    
    try {
      // Check user accounts from Supabase
      const success = await checkUserLoginInSupabase(username, password);
      return success;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const checkUserLoginInSupabase = async (username: string, _password: string): Promise<boolean> => {
    try {
      console.log('📡 Checking user login in Supabase...', { username });
      
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', username)
        .single();

      if (error) {
        console.error('❌ Supabase query error:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        toast.error('Ongeldige gebruikersnaam of wachtwoord');
        return false;
      }

      if (!data) {
        console.log('❌ User not found in Supabase');
        toast.error('Ongeldige gebruikersnaam of wachtwoord');
        return false;
      }

      // TODO: Implement proper password verification with hashing
      // For now, we're accepting any password during migration
      console.log(`✅ User found in Supabase: ${data.username}`);

      // Update last login
      await supabase
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', data.id);

      const isAdminUser = data.role === 'admin';
      const isEmployeeUser = data.role === 'employee';

      const userData = {
        userId: data.id,
        username: data.username,
        companyName: data.company_name,
        isAdmin: isAdminUser,
        isEmployee: isEmployeeUser,
        createdAt: data.created_at,
        role: data.role
      };

      createSession(userData);

      setIsAuthenticated(true);
      setIsAdmin(isAdminUser);
      setIsEmployee(isEmployeeUser);
      setCurrentUser(isAdminUser ? null : {
        id: data.id,
        username: data.username,
        companyName: data.company_name,
        createdAt: data.created_at,
        lastLogin: new Date().toISOString(),
        role: data.role
      });

      toast.success(`Welkom terug, ${data.username}!`);
      return true;

    } catch (error) {
      console.error('Error checking user login:', error);
      toast.error('Fout bij inloggen - probeer opnieuw');
      return false;
    }
  };

    
  const handleLogout = () => {
    console.log('🚪 Logging out user...');
    
    // Destroy session properly
    destroySession(true);
    
    // Reset state
    setIsAuthenticated(false);
    setIsAdmin(false);
    setIsEmployee(false); 
    setCurrentUser(null);
    
    console.log('✅ Logout completed - session destroyed');
  };

  const renderDashboard = () => {
    if (isAdmin) {
      return <AdminDashboard />;
    } else if (isEmployee) {
      return <EmployeeDashboard />;
    } else {
      return <UserDashboard />;
    }
  };

  return (
    <AuthProvider value={{ 
      isAuthenticated, 
      isAdmin, 
      isEmployee, 
      login: handleLogin, 
      logout: handleLogout 
    }}>
      <SignsProvider>
        <InvoiceProvider>
          <div className="App font-montserrat">
            {!isAuthenticated ? (
              <LoginPage onLogin={handleLogin} />
            ) : (
              <>
                <MonthlyInvoiceProcessor />
                {renderDashboard()}
              </>
            )}
            <Toaster position="top-right" />
          </div>
        </InvoiceProvider>
      </SignsProvider>
    </AuthProvider>
  );
}

export default App;