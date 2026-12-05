import type { Employee } from './types';

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashPin(employeeId: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`${employeeId}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPin(e: Pick<Employee, 'id' | 'pinHash'>, pin: string): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  return (await hashPin(e.id, pin)) === e.pinHash;
}
