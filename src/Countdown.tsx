import { Platform } from 'react-native';
import { daysBetween } from './domain';
import { LinkButton, T } from './ui';

export function Countdown({ today, date, onEarly }: { today: string; date: string; onEarly: () => void }) {
  return (
    <>
      <T kind="title" style={{ fontSize: 40, lineHeight: 46 }}>{daysBetween(today, date)} gün kaldı</T>
      <T>{Platform.OS === 'web' ? 'Tarayıcıya hatırlatma gelmez, günü takvimine not et.' : 'Bir hafta kala ve günü gelince bu telefona hatırlatma gelir.'}</T>
      <LinkButton label="Erken belli oldu" onPress={onEarly} />
    </>
  );
}
