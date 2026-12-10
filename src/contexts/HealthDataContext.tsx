import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Reading, RiskAssessment, DailyTip, GlucoseUnit } from '../types';
import { ApiService } from '../services/api';
import { FirebaseService } from '../services/firebaseService';
import { useAuth } from './AuthContext';
import { MLPredictionInput } from '../services/mlEngine';

interface HealthDataContextType {
  readings: Reading[];
  latestReading: Reading | null;
  latestRisk: RiskAssessment | null;
  dailyTip: DailyTip | null;
  preferredUnit: GlucoseUnit;
  backendInfo: { status: 'healthy' | 'offline'; mode: string; url: string };
  loading: boolean;
  setPreferredUnit: (unit: GlucoseUnit) => void;
  refreshData: () => Promise<void>;
  addReading: (data: {
    glucoseValue: number;
    displayUnit: GlucoseUnit;
    measurementTiming: Reading['measurementTiming'];
    recordedAt: string;
    weight?: number;
    sleepHours?: number;
    stressLevel?: 'low' | 'moderate' | 'high';
    notes?: string;
  }) => Promise<Reading>;
  updateReading: (id: string, updates: Partial<Reading>) => Promise<Reading>;
  deleteReading: (id: string) => Promise<void>;
  executeRiskAssessment: (input: MLPredictionInput) => Promise<RiskAssessment>;
}

const HealthDataContext = createContext<HealthDataContextType | undefined>(undefined);

export const HealthDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateProfile } = useAuth();
  const [readings, setReadings] = useState<Reading[]>([]);
  const [latestRisk, setLatestRisk] = useState<RiskAssessment | null>(null);
  const [dailyTip, setDailyTip] = useState<DailyTip | null>(null);
  const [preferredUnit, setPreferredUnitState] = useState<GlucoseUnit>('mg/dL');
  const [loading, setLoading] = useState<boolean>(true);
  const [backendInfo, setBackendInfo] = useState<{ status: 'healthy' | 'offline'; mode: string; url: string }>({
    status: 'healthy',
    mode: 'Firebase Cloud Firestore & Live API',
    url: ApiService.getBackendUrl()
  });

  // Scope preferred glucose unit strictly per user
  useEffect(() => {
    if (!user?.id) {
      setPreferredUnitState('mg/dL');
      return;
    }
    const saved = localStorage.getItem(`preferred_glucose_unit_${user.id}`) as GlucoseUnit | null;
    setPreferredUnitState(saved === 'mmol/L' ? 'mmol/L' : 'mg/dL');
  }, [user?.id]);

  const setPreferredUnit = (unit: GlucoseUnit) => {
    setPreferredUnitState(unit);
    if (user?.id) {
      localStorage.setItem(`preferred_glucose_unit_${user.id}`, unit);
    }
  };

  const refreshData = useCallback(async () => {
    if (!user?.id) {
      setReadings([]);
      setLatestRisk(null);
      setLoading(false);
      return;
    }
    const currentUid = user.id;
    setLoading(true);
    try {
      const [fetchedReadings, fetchedRisk, fetchedTip, health] = await Promise.all([
        ApiService.getReadings(currentUid),
        ApiService.getLatestRiskAssessment(currentUid),
        ApiService.getActiveDailyTip(),
        ApiService.checkBackendHealth()
      ]);
      // Defensive user-id verification before updating state
      setReadings(fetchedReadings.filter(r => r.userId === currentUid));
      setLatestRisk(fetchedRisk && fetchedRisk.userId === currentUid ? fetchedRisk : null);
      setDailyTip(fetchedTip);
      setBackendInfo(health);
    } catch (err) {
      console.error('Error loading health data:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    // Immediately clear previous user's in-memory records when account switches
    setReadings([]);
    setLatestRisk(null);
    refreshData();
  }, [refreshData]);

  // Live Firestore readings synchronization for Firebase-authenticated users
  useEffect(() => {
    const uid = user?.id;
    if (!uid || !FirebaseService.isFirebaseAuthenticatedUser(uid)) return;

    const unsubscribe = FirebaseService.subscribeToReadings(uid, (cloudReadings) => {
      const sorted = cloudReadings
        .filter(r => r.userId === uid)
        .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
      setReadings(sorted);
      ApiService.cacheReadingsForUser(uid, sorted);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [user?.id]);

  const addReading = async (data: Parameters<HealthDataContextType['addReading']>[0]) => {
    if (!user?.id) {
      throw new Error('يجب تسجيل الدخول أولاً لتسجيل قراءات السكر.');
    }
    const newRd = await ApiService.addReading(data);
    // Automatically sync updated weight to the user's static Profile page
    if (
      user &&
      typeof data.weight === 'number' &&
      !Number.isNaN(data.weight) &&
      data.weight >= 0 &&
      data.weight <= 350 &&
      Math.abs(data.weight - (user.weight ?? 0)) >= 0.1
    ) {
      try {
        await updateProfile({ weight: Number(data.weight.toFixed(1)) });
      } catch {
        // Non-blocking profile sync
      }
    }
    await refreshData();
    return newRd;
  };

  const updateReading = async (id: string, updates: Partial<Reading>) => {
    const updated = await ApiService.updateReading(id, updates);
    if (
      user &&
      typeof updates.weight === 'number' &&
      !Number.isNaN(updates.weight) &&
      updates.weight >= 0 &&
      updates.weight <= 350 &&
      Math.abs(updates.weight - (user.weight ?? 0)) >= 0.1
    ) {
      try {
        await updateProfile({ weight: Number(updates.weight.toFixed(1)) });
      } catch {
        // Non-blocking profile sync
      }
    }
    await refreshData();
    return updated;
  };

  const deleteReading = async (id: string) => {
    await ApiService.deleteReading(id);
    await refreshData();
  };

  const executeRiskAssessment = async (input: MLPredictionInput) => {
    const res = await ApiService.calculateRisk(input);
    setLatestRisk(res);

    // Automatically sync any changed static health attributes back to the user's Profile page
    if (user) {
      const profileUpdates: Partial<typeof user> = {};
      if (typeof input.age === 'number' && input.age >= 0 && input.age <= 120 && input.age !== user.age) {
        profileUpdates.age = Math.round(input.age);
      }
      if (typeof input.familyHistory === 'boolean' && input.familyHistory !== user.familyHistory) {
        profileUpdates.familyHistory = input.familyHistory;
      }
      if (input.physicalActivity && input.physicalActivity !== user.physicalActivity) {
        profileUpdates.physicalActivity = input.physicalActivity;
      }
      if (typeof input.bmi === 'number' && input.bmi >= 0 && input.bmi <= 70) {
        const currentHeightCm = user.height && user.height > 0 ? user.height : 170;
        const currentBmi = user.weight > 0 ? user.weight / Math.pow(currentHeightCm / 100, 2) : 0;
        if (Math.abs(input.bmi - currentBmi) >= 0.2) {
          const derivedWeight = Number((input.bmi * Math.pow(currentHeightCm / 100, 2)).toFixed(1));
          if (derivedWeight >= 0 && derivedWeight <= 350) {
            profileUpdates.weight = derivedWeight;
          }
        }
      }

      if (Object.keys(profileUpdates).length > 0) {
        try {
          await updateProfile(profileUpdates);
        } catch {
          // Non-blocking profile sync
        }
      }
    }

    return res;
  };

  const latestReading = readings.length > 0 ? readings[0] : null;

  return (
    <HealthDataContext.Provider value={{
      readings,
      latestReading,
      latestRisk,
      dailyTip,
      preferredUnit,
      backendInfo,
      loading,
      setPreferredUnit,
      refreshData,
      addReading,
      updateReading,
      deleteReading,
      executeRiskAssessment
    }}>
      {children}
    </HealthDataContext.Provider>
  );
};

export const useHealthData = () => {
  const context = useContext(HealthDataContext);
  if (!context) throw new Error('useHealthData must be used within a HealthDataProvider');
  return context;
};
