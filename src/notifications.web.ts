import type { Reminder } from './domain';

// Tarayıcıda telefon hatırlatması kurulamaz.
export const askPermission = async () => false;
export const syncReminders = (_: Reminder[]) => {};
export const useOpenFromNotification = () => {};
