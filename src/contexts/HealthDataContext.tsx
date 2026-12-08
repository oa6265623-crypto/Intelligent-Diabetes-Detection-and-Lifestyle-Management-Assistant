import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Reading, RiskAssessment, DailyTip, GlucoseUnit } from '../types';
import { ApiService } from '../services/api';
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
  const { user } = useAuth();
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

  const addReading = async (data: Parameters<HealthDataContextType['addReading']>[0]) => {
    const newRd = await ApiService.addReading(data);
    await refreshData();
    return newRd;
  };

  const updateReading = async (id: string, updates: Partial<Reading>) => {
    const updated = await ApiService.updateReading(id, updates);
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
