import { createContext, useContext } from 'react';

export type ApiConnectionState = 'checking' | 'online' | 'offline';

export interface ApiStatusContextValue {
  status: ApiConnectionState;
  engineLabel: string;
  refreshStatus: () => Promise<boolean>;
}

export const ApiStatusContext = createContext<ApiStatusContextValue>({
  status: 'checking',
  engineLabel: 'Verificando API...',
  refreshStatus: async () => false,
});

export function useApiStatus() {
  return useContext(ApiStatusContext);
}
