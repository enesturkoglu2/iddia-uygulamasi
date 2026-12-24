import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Kartı resme çevirip telefonun paylaşma penceresini açar. */
export async function shareCard(card: RefObject<HostInstance | null>) {
  const uri = await captureRef(card, { format: 'png', result: 'tmpfile', fileName: 'iddia-karti' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'İddia kartını paylaş' });
}
