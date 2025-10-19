import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { Patient } from '@shared/schema';

interface PatientContextType {
  selectedPatient: Patient | null;
  setSelectedPatient: (patient: Patient | null) => void;
  clearPatient: () => void;
}

const PatientContext = createContext<PatientContextType | undefined>(undefined);

export function PatientProvider({ children }: { children: ReactNode }) {
  const [selectedPatient, setSelectedPatientState] = useState<Patient | null>(() => {
    // Load from localStorage on init
    const stored = localStorage.getItem('orthomate_currentPatient');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return null;
      }
    }
    return null;
  });

  const setSelectedPatient = (patient: Patient | null) => {
    setSelectedPatientState(patient);
    if (patient) {
      localStorage.setItem('orthomate_currentPatient', JSON.stringify(patient));
    } else {
      localStorage.removeItem('orthomate_currentPatient');
    }
  };

  const clearPatient = () => {
    setSelectedPatientState(null);
    localStorage.removeItem('orthomate_currentPatient');
  };

  return (
    <PatientContext.Provider value={{ selectedPatient, setSelectedPatient, clearPatient }}>
      {children}
    </PatientContext.Provider>
  );
}

export function usePatient() {
  const context = useContext(PatientContext);
  if (context === undefined) {
    throw new Error('usePatient must be used within a PatientProvider');
  }
  return context;
}
