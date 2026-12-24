import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { type Reminder } from './domain';

const PREFIX = 'iddia-';
const CHANNEL = 'hatirlatma';
// iOS bir uygulama için en fazla 64 bekleyen bildirim tutar.
const MAX_SCHEDULED = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'İddia hatırlatmaları', importance: Notifications.AndroidImportance.HIGH });
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

let queue: Promise<unknown> = Promise.resolve();

/** Telefonda kurulu hatırlatmaları verilen listeyle aynı yapar. */
export function syncReminders(reminders: Reminder[]) {
  queue = queue.then(async () => {
    const wanted = reminders.slice(0, MAX_SCHEDULED);
    const keep = new Set(wanted.map((r) => PREFIX + r.key));
    for (const s of await Notifications.getAllScheduledNotificationsAsync()) {
      if (s.identifier.startsWith(PREFIX) && !keep.has(s.identifier)) {
        await Notifications.cancelScheduledNotificationAsync(s.identifier);
      }
    }
    for (const r of wanted) {
      await Notifications.scheduleNotificationAsync({
        identifier: PREFIX + r.key,
        content: { title: r.title, body: r.body, sound: true, data: { betId: r.betId } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  }).catch((e) => console.warn('Hatırlatmalar kurulamadı', e));
}

/** Bildirime dokununca ilgili iddiayı açar. */
export function useOpenFromNotification() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const betId = response?.notification.request.content.data?.betId;
    if (typeof betId !== 'string') return;
    Notifications.clearLastNotificationResponseAsync();
    router.push({ pathname: '/iddia/[id]', params: { id: betId } });
  }, [response, router]);
}
