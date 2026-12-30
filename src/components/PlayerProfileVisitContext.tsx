import React, { createContext, useContext } from 'react';

type OpenPlayerProfile = (name: string) => void;

const PlayerProfileVisitContext = createContext<OpenPlayerProfile | undefined>(undefined);

export const PlayerProfileVisitProvider: React.FC<{
  value?: OpenPlayerProfile;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <PlayerProfileVisitContext.Provider value={value}>
    {children}
  </PlayerProfileVisitContext.Provider>
);

export function usePlayerProfileVisit(): OpenPlayerProfile | undefined {
  return useContext(PlayerProfileVisitContext);
}
