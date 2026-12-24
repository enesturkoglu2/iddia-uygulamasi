import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Tarayıcı resim paylaşabiliyorsa paylaşır, yoksa indirir. */
export async function shareCard(card: RefObject<HostInstance | null>) {
  const uri = await captureRef(card, { format: 'png', result: 'data-uri' });
  const file = new File([await (await fetch(uri)).blob()], 'iddia-karti.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      // Pencereyi kapatmak hata değildir.
      if ((e as Error).name !== 'AbortError') throw e;
    }
    return;
  }
  const link = document.createElement('a');
  link.href = uri;
  link.download = file.name;
  link.click();
}
