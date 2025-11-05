// Sign data interface with monthly invoicing support
export interface SignData {
  id: string;
  companyName: string;
  address: string;
  boardType: string;
  lat: number;
  lng: number;
  imageUrl?: string;
  status: SignStatus;
  invoiceStatus?: 'pending' | 'invoiced';
  createdAt: string;
  updatedAt: string;
  placedAt?: string;
  removalRequestedAt?: string;
  trashedAt?: string;
  statusHistory: StatusHistoryItem[];
  adminNotes?: string;
  userId?: string;
  placementDetails?: {
    specificLocation?: string;
    orientation?: string;
    placementImages?: string[];
  };
  proofImages?: {
    placed?: string;
    removed?: string;
    sold?: string;
    batteryReplaced?: string;
  };
  soldStatus?: 'none' | 'requested' | 'confirmed' | 'placed';
  soldRequestedAt?: string;
  batteryReplacementRequested?: boolean;
  batteryReplacementRequestedAt?: string;
  batteryReplacedAt?: string;
  invoicedPeriods?: string[]; // Array of "YYYY-MM" strings
}

export type SignStatus = 
  | 'pending' 
  | 'confirmed' 
  | 'placed' 
  | 'removal-requested' 
  | 'removal-confirmed' 
  | 'removed' 
  | 'trashed' 
  | 'deleted';

export interface StatusHistoryItem {
  status: SignStatus;
  date: string;
}

// Invoice interface with monthly periods
export interface Invoice {
  id: string;
  invoiceNumber?: string;
  signId: string; // Can be 'combined' for monthly invoices
  userId?: string;
  companyName: string;
  address: string;
  billingDetails: BillingDetails;
  amount: number;
  status: InvoiceStatus;
  reminderStatus: ReminderStatus;
  createdAt: string;
  updatedAt?: string;
  dueDate: string;
  paidAt?: string;
  deletedAt?: string;
  lastReminderSent?: string;
  days: number;
  signDetails?: Array<{
    id: string;
    address: string;
    days: number;
    cost: number;
  }>;
  // Belgian follow-up system fields
  firstReminderSent?: string;
  waitingPeriodEnd?: string;
  interestStartDate?: string;
  totalInterest?: number;
  forfaitaryCompensation?: number;
  totalAmountDue?: number;
  pricingUsed?: {
    baseCost: number;
    dailyCost: number;
  };
  // Monthly invoicing fields
  invoicePeriodStart: string;
  invoicePeriodEnd: string;
  invoicePeriod: string; // "YYYY-MM" format
}

export type InvoiceStatus = 'unpaid' | 'paid';
export type ReminderStatus = 'none' | 'first' | 'second' | 'final';

export interface BillingDetails {
  name: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  vatNumber: string;
  email: string;
  reference?: string;
}

export interface Company {
  name: string;
  signsCount: number;
}

// Pricing interfaces
export interface PricingSettings {
  useCustomPricing: boolean;
  baseCost: number;
  dailyCost: number;
  boardTypePricing?: BoardTypePricing[];
}

export interface BoardTypePricing {
  boardType: string;
  baseCost: number;
  dailyCost: number;
}

// Belgian follow-up system interfaces
export interface ReminderEmail {
  to: string;
  subject: string;
  body: string;
  invoiceId: string;
  reminderType: 'first' | 'second' | 'final';
}

export interface InterestCalculation {
  principal: number;
  rate: number;
  daysLate: number;
  interestAmount: number;
}

export interface ForfaitaryCompensation {
  invoiceAmount: number;
  compensationAmount: number;
  tier: 'tier1' | 'tier2' | 'tier3';
}

// Work distribution interfaces
export interface Employee {
  id: string;
  username: string;
  companyName: string;
}

export interface WorkAssignment {
  employeeId: string;
  employeeName: string;
  placementSigns: SignData[];
  removalSigns: SignData[];
  soldSigns: SignData[];
  batteryReplacementSigns: SignData[];
  totalSigns: number;
  centerLat: number;
  centerLng: number;
}