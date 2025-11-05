// Work distribution utility for employees
import { SignData } from '../types';
import { decryptData } from './encryption';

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

/**
 * Calculate distance between two coordinates using Haversine formula
 */
export const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

/**
 * Calculate the center point of a group of signs
 */
export const calculateCenter = (signs: SignData[]): { lat: number; lng: number } => {
  if (signs.length === 0) return { lat: 50.8503, lng: 4.3517 }; // Brussels default
  
  const totalLat = signs.reduce((sum, sign) => sum + sign.lat, 0);
  const totalLng = signs.reduce((sum, sign) => sum + sign.lng, 0);
  
  return {
    lat: totalLat / signs.length,
    lng: totalLng / signs.length
  };
};

/**
 * Get all employees from encrypted storage
 */
export const getAllEmployees = (): Employee[] => {
  try {
    const savedUsers = localStorage.getItem('userAccounts_encrypted');
    if (savedUsers) {
      const encryptedData = JSON.parse(savedUsers);
      const decryptedData = decryptData(encryptedData);
      const users = JSON.parse(decryptedData);
      
      return users
        .filter((user: any) => user.role === 'employee')
        .map((user: any) => ({
          id: user.id,
          username: user.username,
          companyName: user.companyName
        }));
    }
  } catch (error) {
    console.error('Error loading employees:', error);
  }
  
  return [];
};

/**
 * Create a persistent work assignment storage key
 */
const getWorkAssignmentKey = () => 'workAssignments_v3';

/**
 * Save work assignments to localStorage
 */
const saveWorkAssignments = (assignments: WorkAssignment[]) => {
  try {
    localStorage.setItem(getWorkAssignmentKey(), JSON.stringify(assignments));
    console.log('💾 Work assignments saved to localStorage');
  } catch (error) {
    console.error('Error saving work assignments:', error);
  }
};

/**
 * Load work assignments from localStorage
 */
const loadWorkAssignments = (): WorkAssignment[] => {
  try {
    const saved = localStorage.getItem(getWorkAssignmentKey());
    if (saved) {
      const assignments = JSON.parse(saved);
      
      // Ensure all assignments have proper array properties
      const normalizedAssignments = assignments.map((assignment: any) => ({
        ...assignment,
        placementSigns: Array.isArray(assignment.placementSigns) ? assignment.placementSigns : [],
        removalSigns: Array.isArray(assignment.removalSigns) ? assignment.removalSigns : [],
        soldSigns: Array.isArray(assignment.soldSigns) ? assignment.soldSigns : [],
        batteryReplacementSigns: Array.isArray(assignment.batteryReplacementSigns) ? assignment.batteryReplacementSigns : []
      }));
      
      console.log(`📋 Loaded ${assignments.length} work assignments from localStorage`);
      return normalizedAssignments;
    }
  } catch (error) {
    console.error('Error loading work assignments:', error);
  }
  return [];
};

/**
 * Group signs by location using improved clustering algorithm
 */
export const clusterSignsByLocation = (signs: SignData[], numClusters: number): SignData[][] => {
  if (signs.length === 0 || numClusters <= 0) return [];
  if (numClusters >= signs.length) {
    // Each sign gets its own cluster
    return signs.map(sign => [sign]);
  }
  
  // K-means clustering with multiple iterations for better results
  let bestClusters: SignData[][] = [];
  let bestInertia = Infinity;
  
  // Try multiple random initializations
  for (let attempt = 0; attempt < 5; attempt++) {
    const clusters: SignData[][] = Array(numClusters).fill(null).map(() => []);
    
    // Initialize cluster centers using k-means++ method for better distribution
    const centers = [];
    
    // First center is random
    const firstSign = signs[Math.floor(Math.random() * signs.length)];
    centers.push({ lat: firstSign.lat, lng: firstSign.lng });
    
    // Subsequent centers are chosen based on distance from existing centers
    for (let i = 1; i < numClusters; i++) {
      const distances = signs.map(sign => {
        const minDistToCenter = Math.min(...centers.map(center => 
          calculateDistance(sign.lat, sign.lng, center.lat, center.lng)
        ));
        return minDistToCenter * minDistToCenter; // Square for probability weighting
      });
      
      const totalDistance = distances.reduce((sum, d) => sum + d, 0);
      const random = Math.random() * totalDistance;
      
      let cumulative = 0;
      for (let j = 0; j < signs.length; j++) {
        cumulative += distances[j];
        if (cumulative >= random) {
          centers.push({ lat: signs[j].lat, lng: signs[j].lng });
          break;
        }
      }
    }
    
    // Perform k-means iterations
    for (let iteration = 0; iteration < 10; iteration++) {
      // Clear clusters
      clusters.forEach(cluster => cluster.length = 0);
      
      // Assign each sign to the nearest cluster center
      signs.forEach(sign => {
        let minDistance = Infinity;
        let closestCluster = 0;
        
        centers.forEach((center, index) => {
          const distance = calculateDistance(sign.lat, sign.lng, center.lat, center.lng);
          if (distance < minDistance) {
            minDistance = distance;
            closestCluster = index;
          }
        });
        
        clusters[closestCluster].push(sign);
      });
      
      // Update cluster centers
      let centersChanged = false;
      centers.forEach((center, index) => {
        if (clusters[index].length > 0) {
          const newCenter = calculateCenter(clusters[index]);
          if (Math.abs(newCenter.lat - center.lat) > 0.001 || Math.abs(newCenter.lng - center.lng) > 0.001) {
            center.lat = newCenter.lat;
            center.lng = newCenter.lng;
            centersChanged = true;
          }
        }
      });
      
      if (!centersChanged) break; // Converged
    }
    
    // Calculate inertia (sum of squared distances from points to their cluster centers)
    let inertia = 0;
    clusters.forEach((cluster, index) => {
      cluster.forEach(sign => {
        const distance = calculateDistance(sign.lat, sign.lng, centers[index].lat, centers[index].lng);
        inertia += distance * distance;
      });
    });
    
    if (inertia < bestInertia) {
      bestInertia = inertia;
      bestClusters = clusters.map(cluster => [...cluster]); // Deep copy
    }
  }
  
  // Remove empty clusters
  const nonEmptyClusters = bestClusters.filter(cluster => cluster.length > 0);
  
  console.log(`🗺️ Created ${nonEmptyClusters.length} location clusters with inertia ${bestInertia.toFixed(2)}`);
  
  return nonEmptyClusters;
};

/**
 * Distribute work among employees based on location and workload
 */
export const distributeWorkAmongEmployees = (
  placementSigns: SignData[],
  removalSigns: SignData[],
  soldSigns: SignData[] = [],
  batteryReplacementSigns: SignData[] = []
): WorkAssignment[] => { 
  const employees = getAllEmployees();
  
  if (employees.length === 0) {
    console.log('📋 No employees found for work distribution');
    return [];
  }
  
  console.log(`👥 Distributing work among ${employees.length} employees`);
  console.log(`📍 ${placementSigns.length} placement signs, ${removalSigns.length} removal signs, ${soldSigns.length} sold signs, ${batteryReplacementSigns.length} battery replacements`);
  
  // Always create fresh assignments - no caching
  const allSigns = [...placementSigns, ...removalSigns, ...soldSigns, ...batteryReplacementSigns];
  
  if (allSigns.length === 0) {
    const emptyAssignments = employees.map(emp => ({
      employeeId: emp.id,
      employeeName: emp.username,
      placementSigns: [],
      removalSigns: [],
      soldSigns: [],
      batteryReplacementSigns: [],
      totalSigns: 0,
      centerLat: 50.8503,
      centerLng: 4.3517
    }));
    return emptyAssignments;
  }
  
  // Cluster signs by location
  const signClusters = clusterSignsByLocation(allSigns, employees.length);
  
  console.log(`🗺️ Created ${signClusters.length} location clusters`);
  
  // Assign clusters to employees
  const assignments: WorkAssignment[] = [];
  
  employees.forEach((employee, index) => {
    const cluster = signClusters[index] || [];
    
    // Separate different types of signs within this cluster
    const clusterPlacementSigns = cluster.filter(sign => 
      placementSigns.some(ps => ps.id === sign.id)
    );
    const clusterRemovalSigns = cluster.filter(sign => 
      removalSigns.some(rs => rs.id === sign.id)
    );
    const clusterSoldSigns = cluster.filter(sign => 
      soldSigns.some(ss => ss.id === sign.id)
    );
    const clusterBatteryReplacementSigns = cluster.filter(sign => 
      batteryReplacementSigns.some(bs => bs.id === sign.id)
    );
    
    const center = calculateCenter(cluster);
    
    const assignment: WorkAssignment = {
      employeeId: employee.id,
      employeeName: employee.username,
      placementSigns: clusterPlacementSigns,
      removalSigns: clusterRemovalSigns,
      soldSigns: clusterSoldSigns,
      batteryReplacementSigns: clusterBatteryReplacementSigns,
      totalSigns: cluster.length,
      centerLat: center.lat,
      centerLng: center.lng
    };
    
    assignments.push(assignment);
    
    console.log(`👤 ${employee.username}: ${clusterPlacementSigns.length} placements, ${clusterRemovalSigns.length} removals, ${clusterSoldSigns.length} sold, ${clusterBatteryReplacementSigns.length} battery (total: ${cluster.length})`);
  });
  
  return assignments;
};

/**
 * Get work assignment for a specific employee - ALWAYS FRESH
 */
export const getEmployeeWorkAssignment = (employeeId: string, allSigns?: SignData[]): WorkAssignment | null => {
  console.log(`🔍 Getting work assignment for employee ID: "${employeeId}" (type: ${typeof employeeId})`);
  
  if (!employeeId) {
    console.log('ℹ️ No employee ID provided for work assignment');
    return null;
  }
  
  const currentSigns = allSigns || JSON.parse(localStorage.getItem('allSigns') || '[]');
  console.log(`📊 Total signs available: ${currentSigns.length}`);
  
  const placementSigns = currentSigns.filter((sign: SignData) => sign.status === 'confirmed');
  const removalSigns = currentSigns.filter((sign: SignData) => sign.status === 'removal-confirmed');
  const soldSigns = currentSigns.filter((sign: SignData) => sign.soldStatus === 'confirmed');
  const batteryReplacementSigns = currentSigns.filter((sign: SignData) => sign.batteryReplacementRequested === true);
  
  console.log(`📊 Available work for assignment: ${placementSigns.length} placement, ${removalSigns.length} removal, ${soldSigns.length} sold, ${batteryReplacementSigns.length} battery`);
  
  // Always create fresh assignments based on current work
  if (placementSigns.length > 0 || removalSigns.length > 0 || soldSigns.length > 0 || batteryReplacementSigns.length > 0) {
    console.log(`🔄 Creating work assignments for ${placementSigns.length + removalSigns.length + soldSigns.length + batteryReplacementSigns.length} total tasks...`);
    const newAssignments = distributeWorkAmongEmployees(placementSigns, removalSigns, soldSigns, batteryReplacementSigns);
    console.log(`👥 Created ${newAssignments.length} assignments for employees`);
    
    const employeeAssignment = newAssignments.find(a => a.employeeId === employeeId);
    
    if (employeeAssignment) {
      console.log(`✅ Employee "${employeeId}" assigned: ${employeeAssignment.placementSigns.length} placement, ${employeeAssignment.removalSigns.length} removal, ${employeeAssignment.soldSigns.length} sold, ${employeeAssignment.batteryReplacementSigns.length} battery (total: ${employeeAssignment.totalSigns})`);
      return employeeAssignment;
    } else {
      console.log(`❌ Employee "${employeeId}" not found in ${newAssignments.length} assignments`);
      newAssignments.forEach((assignment, index) => {
        console.log(`   Assignment ${index}: "${assignment.employeeId}" (${assignment.employeeName}) - ${assignment.totalSigns} tasks`);
      });
    }
  } else {
    console.log(`ℹ️ No work available for assignment`);
  }
  
  return null;
};

/**
 * Clear cached work assignments (call when signs are updated)
 */
export const clearWorkAssignments = (): void => {
  localStorage.removeItem(getWorkAssignmentKey());
  console.log('🗑️ Cleared cached work assignments');
  
  // Also clear employee-specific completed tasks
  const allKeys = Object.keys(localStorage);
  allKeys.forEach(key => {
    if (key.startsWith('completedTasks_') || key.startsWith('completedSoldTasks_') || key.startsWith('completedPlacementTasks_') || key.startsWith('completedBatteryTasks_')) {
      localStorage.removeItem(key);
      console.log('🗑️ Cleared employee task:', key);
    }
  });
};