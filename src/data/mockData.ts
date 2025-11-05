import { SignData, SignStatus } from '../types';
import { v4 as uuidv4 } from '../utils/uuid';

// Generate dates in the past
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const createStatusHistory = (status: SignStatus, baseDaysAgo: number) => {
  const history = [];
  
  switch (status) {
    case 'placed':
      history.push({ status: 'pending', date: daysAgo(baseDaysAgo + 4) });
      history.push({ status: 'confirmed', date: daysAgo(baseDaysAgo + 2) });
      history.push({ status: 'placed', date: daysAgo(baseDaysAgo) });
      break;
      
    case 'removal-requested':
      history.push({ status: 'pending', date: daysAgo(baseDaysAgo + 10) });
      history.push({ status: 'confirmed', date: daysAgo(baseDaysAgo + 8) });
      history.push({ status: 'placed', date: daysAgo(baseDaysAgo + 7) });
      history.push({ status: 'removal-requested', date: daysAgo(baseDaysAgo) });
      break;
      
    case 'removal-confirmed':
      history.push({ status: 'pending', date: daysAgo(baseDaysAgo + 15) });
      history.push({ status: 'confirmed', date: daysAgo(baseDaysAgo + 13) });
      history.push({ status: 'placed', date: daysAgo(baseDaysAgo + 12) });
      history.push({ status: 'removal-requested', date: daysAgo(baseDaysAgo + 2) });
      history.push({ status: 'removal-confirmed', date: daysAgo(baseDaysAgo) });
      break;
      
    case 'removed':
      history.push({ status: 'pending', date: daysAgo(baseDaysAgo + 20) });
      history.push({ status: 'confirmed', date: daysAgo(baseDaysAgo + 18) });
      history.push({ status: 'placed', date: daysAgo(baseDaysAgo + 17) });
      history.push({ status: 'removal-requested', date: daysAgo(baseDaysAgo + 5) });
      history.push({ status: 'removal-confirmed', date: daysAgo(baseDaysAgo + 2) });
      history.push({ status: 'removed', date: daysAgo(baseDaysAgo) });
      break;
      
    default:
      history.push({ status: 'pending', date: daysAgo(baseDaysAgo) });
  }
  
  return history;
};

// Mock data for testing - can be populated with test data if needed
export const mockSigns: SignData[] = [];
export const demoUsers = {};