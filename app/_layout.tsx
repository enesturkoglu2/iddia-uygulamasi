import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { useOpenFromNotification } from '../src/notifications';
import { StoreProvider } from '../src/store';
import { useGround } from '../src/theme';

SplashScreen.preventAutoHideAsync();

function Screens() {
  useOpenFromNotification();
  const ground = useGround();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: ground.base } }} />;
}

export default function Layout() {
  const [fontsReady, fontProblem] = useFonts({
    Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold, Gabarito_700Bold, Gabarito_800ExtraBold,
  });
  const [storeReady, setStoreReady] = useState(false);
  const onReady = useCallback(() => setStoreReady(true), []);
  const ready = storeReady && (fontsReady || !!fontProblem);

  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);

  return (
    <StoreProvider onReady={onReady}>
      <StatusBar style="dark" />
      {ready ? <Screens /> : null}
    </StoreProvider>
  );
}
