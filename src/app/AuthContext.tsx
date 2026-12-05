import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { can as roleCan, type Action } from '../domain/permissions';
import type { Employee, Id } from '../domain/types';
import { useDb } from '../data/StoreContext';

interface AuthApi {
  employee: Employee | null;
  signIn(e: Employee): void;
  lock(): void;
  can(action: Action): boolean;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [employeeId, setEmployeeId] = useState<Id | null>(null);
  const employee = db.employees.find((e) => e.id === employeeId && e.active) ?? null;
  const api = useMemo<AuthApi>(
    () => ({
      employee,
      signIn: (e) => setEmployeeId(e.id),
      lock: () => setEmployeeId(null),
      can: (action) => employee !== null && roleCan(employee.role, action),
    }),
    [employee],
  );
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const api = useContext(AuthContext);
  if (!api) throw new Error('AuthProvider manquant');
  return api;
}
