import * as Linking from 'expo-linking';
import { Share } from 'react-native';
import { webUrl } from './config';
import type { Bet } from './domain';

export const inviteLink = (id: string) => (webUrl ? `${webUrl}/davet/${id}` : Linking.createURL(`/davet/${id}`));

export const shareInvite = (bet: Bet) =>
  Share.share({
    message: `${bet.friendName}, seninle iddiaya giriyorum: "${bet.text}"\nNeyine: ${bet.stake}\n\nİmzala: ${inviteLink(bet.id)}\nDavet kodu: ${bet.id}`,
  });
