// Session management utility to handle multi-user access
import toast from 'react-hot-toast';

interface SessionData {
  userId: string;
  username: string;
  isAdmin: boolean;
  isEmployee: boolean;
  loginTime: number;
  lastActivity: number;
  sessionId: string;
  companyName?: string;
  createdAt?: string;
  role?: 'user' | 'employee' | 'admin';
}

const SESSION_KEY = 'currentSession';
const SESSION_TIMEOUT_USER = 60 * 60 * 1000; // 1 hour for regular users
const SESSION_TIMEOUT_ADMIN = 0; // No timeout for admin
const SESSION_TIMEOUT_EMPLOYEE = 0; // No timeout for employees
const ACTIVITY_CHECK_INTERVAL = 60 * 1000; // Check every minute
const SESSION_CONFLICT_CHECK_INTERVAL = 5 * 1000; // Check for conflicts every 5 seconds

let activityCheckInterval: NodeJS.Timeout | null = null;
let conflictCheckInterval: NodeJS.Timeout | null = null;
let currentSessionId: string | null = null;

/**
 * Generate a unique session ID
 */
const generateSessionId = (): string => {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Get current session from localStorage
 */
export const getCurrentSession = (): SessionData | null => {
  try {
    const sessionData = localStorage.getItem(SESSION_KEY);
    if (sessionData) {
      return JSON.parse(sessionData);
    }
  } catch (error) {
    console.error('Error reading session:', error);
  }
  return null;
};

/**
 * Check if current session is valid (not expired)
 */
export const isSessionValid = (session: SessionData | null = null): boolean => {
  const sessionData = session || getCurrentSession();
  if (!sessionData) return false;
  
  // Admin and employees never expire
  if (sessionData.isAdmin || sessionData.isEmployee) {
    return true;
  }
  
  const now = Date.now();
  const timeSinceLastActivity = now - sessionData.lastActivity;
  
  return timeSinceLastActivity < SESSION_TIMEOUT_USER;
};

/**
 * Update last activity timestamp
 */
export const updateActivity = (): void => {
  const session = getCurrentSession();
  if (session && currentSessionId === session.sessionId) {
    session.lastActivity = Date.now();
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
};

/**
 * Create a new session
 */
export const createSession = (userData: {
  userId: string;
  username: string;
  isAdmin: boolean;
  isEmployee: boolean;
  companyName?: string;
  createdAt?: string;
  role?: 'user' | 'employee' | 'admin';
}): SessionData => {
  const sessionId = generateSessionId();
  const now = Date.now();
  
  const sessionData: SessionData = {
    ...userData,
    loginTime: now,
    lastActivity: now,
    sessionId
  };
  
  // Check if someone else is already logged in
  const existingSession = getCurrentSession();
  if (existingSession && existingSession.sessionId !== sessionId) {
    console.log('🔄 Replacing existing session');
    toast.success('Vorige sessie beëindigd - u bent nu ingelogd');
  }
  
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
  localStorage.setItem('currentUser', JSON.stringify(userData)); // Keep for compatibility
  
  currentSessionId = sessionId;
  
  // Start activity monitoring
  startActivityMonitoring();
  startConflictMonitoring();
  
  console.log(`✅ Session created: ${sessionId} for user ${userData.username}`);
  return sessionData;
};

/**
 * Destroy current session
 */
export const destroySession = (showMessage = true): void => {
  const session = getCurrentSession();
  
  if (session && showMessage) {
    console.log(`🚪 Destroying session: ${session.sessionId} for user ${session.username}`);
  }
  
  // Clear session data
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('currentUser');
  
  // Stop monitoring
  stopActivityMonitoring();
  stopConflictMonitoring();
  
  currentSessionId = null;
  
  if (showMessage) {
    toast.success('Succesvol uitgelogd');
  }
};

/**
 * Check for session conflicts (someone else logged in)
 */
const checkForSessionConflict = (): boolean => {
  const session = getCurrentSession();
  
  if (!session) {
    return false; // No session to conflict with
  }
  
  // Check if our session ID matches the stored one
  if (currentSessionId && session.sessionId !== currentSessionId) {
    console.log('⚠️ Session conflict detected - someone else logged in');
    toast.error('Iemand anders is ingelogd op dit account. U wordt uitgelogd.');
    
    // Force logout without showing success message
    destroySession(false);
    
    // Reload page to show login screen
    setTimeout(() => {
      window.location.reload();
    }, 2000);
    
    return true;
  }
  
  return false;
};

/**
 * Check if session has expired due to inactivity
 */
const checkSessionExpiry = (): boolean => {
  const session = getCurrentSession();
  
  if (!session) {
    return false; // No session to expire
  }
  
  if (!isSessionValid(session)) {
    console.log('⏰ Session expired due to inactivity');
    toast.error('Sessie verlopen door inactiviteit. Log opnieuw in.');
    
    destroySession(false);
    
    // Reload page to show login screen
    setTimeout(() => {
      window.location.reload();
    }, 2000);
    
    return true;
  }
  
  return false;
};

/**
 * Start monitoring user activity and session validity
 */
const startActivityMonitoring = (): void => {
  // Clear existing interval
  if (activityCheckInterval) {
    clearInterval(activityCheckInterval);
  }
  
  // Check session validity every minute
  activityCheckInterval = setInterval(() => {
    checkSessionExpiry();
  }, ACTIVITY_CHECK_INTERVAL);
  
  // Update activity on user interactions
  const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
  
  const activityHandler = () => {
    updateActivity();
  };
  
  events.forEach(event => {
    document.addEventListener(event, activityHandler, { passive: true });
  });
  
  console.log('👀 Activity monitoring started');
};

/**
 * Start monitoring for session conflicts
 */
const startConflictMonitoring = (): void => {
  // Clear existing interval
  if (conflictCheckInterval) {
    clearInterval(conflictCheckInterval);
  }
  
  // Check for conflicts every 5 seconds
  conflictCheckInterval = setInterval(() => {
    checkForSessionConflict();
  }, SESSION_CONFLICT_CHECK_INTERVAL);
  
  console.log('🔍 Conflict monitoring started');
};

/**
 * Stop activity monitoring
 */
const stopActivityMonitoring = (): void => {
  if (activityCheckInterval) {
    clearInterval(activityCheckInterval);
    activityCheckInterval = null;
  }
  
  // Remove event listeners
  const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
  
  const activityHandler = () => {
    updateActivity();
  };
  
  events.forEach(event => {
    document.removeEventListener(event, activityHandler);
  });
  
  console.log('👀 Activity monitoring stopped');
};

/**
 * Stop conflict monitoring
 */
const stopConflictMonitoring = (): void => {
  if (conflictCheckInterval) {
    clearInterval(conflictCheckInterval);
    conflictCheckInterval = null;
  }
  
  console.log('🔍 Conflict monitoring stopped');
};

/**
 * Get session info for display
 */
export const getSessionInfo = (): {
  isActive: boolean;
  timeRemaining: number;
  username: string;
  loginTime: Date;
} | null => {
  const session = getCurrentSession();
  if (!session || !isSessionValid(session)) {
    return null;
  }
  
  // Admin and employees have unlimited time
  if (session.isAdmin || session.isEmployee) {
    return {
      isActive: true,
      timeRemaining: Infinity,
      username: session.username,
      loginTime: new Date(session.loginTime)
    };
  }
  
  const now = Date.now();
  const timeRemaining = SESSION_TIMEOUT_USER - (now - session.lastActivity);
  
  return {
    isActive: true,
    timeRemaining,
    username: session.username,
    loginTime: new Date(session.loginTime)
  };
};

/**
 * Force logout all sessions (admin function)
 */
export const forceLogoutAllSessions = (): void => {
  console.log('🔒 Force logout all sessions');
  destroySession(false);
  toast.success('Alle sessies beëindigd');
};

/**
 * Initialize session management
 */
export const initializeSessionManagement = (): void => {
  console.log('🚀 Initializing session management...');
  
  // Check if there's an existing valid session
  const existingSession = getCurrentSession();
  if (existingSession && isSessionValid(existingSession)) {
    console.log(`✅ Resuming valid session for ${existingSession.username}`);
    currentSessionId = existingSession.sessionId;
    startActivityMonitoring();
    startConflictMonitoring();
  } else if (existingSession) {
    console.log('⏰ Existing session expired, cleaning up');
    destroySession(false);
  }
};

/**
 * Cleanup session management (call on app unmount)
 */
export const cleanupSessionManagement = (): void => {
  stopActivityMonitoring();
  stopConflictMonitoring();
  console.log('🧹 Session management cleanup completed');
};