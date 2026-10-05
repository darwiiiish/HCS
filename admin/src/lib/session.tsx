'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { tokens } from './api';

type SessionState = 'checking' | 'signedIn' | 'signedOut';

const SessionContext = createContext<SessionState>('checking');

/** Whether an admin is signed in, picking a session back up after a reload. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>('checking');

  useEffect(() => {
    const off = tokens.onChange((signedIn) => setState(signedIn ? 'signedIn' : 'signedOut'));
    if (tokens.accessToken) setState('signedIn');
    else tokens.refresh().then((ok) => setState(ok ? 'signedIn' : 'signedOut'));
    return off;
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
