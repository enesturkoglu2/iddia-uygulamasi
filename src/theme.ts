import { createContext, use } from 'react';

export const color = {
  white: '#ffffff',
  ink: '#1b1533',
  muted: '#57506e',
  blue: '#2a3fe0',
  blueShade: '#1b2ba3',
  bluePale: '#eef0ff',
  blueLine: '#9aa3e6',
  red: '#c8102e',
  redPale: '#ffe8ec',
};

/** Arka plan ve ona uyan tonlar. İlki uygulamanın kendi rengi, diğerini isteyen seçer. */
export const grounds = {
  pink: { name: 'Pembe', base: '#ffc2d1', shade: '#e98fa6', line: '#a8758a', disabled: '#f2a5b9', disabledText: '#7a4256' },
  blue: { name: 'Açık mavi', base: '#c9dcff', shade: '#8fb0ea', line: '#6f82ad', disabled: '#a9c4f5', disabledText: '#3d4f7c' },
};
export type GroundName = keyof typeof grounds;

export const Ground = createContext<Omit<(typeof grounds)['pink'], 'name'>>(grounds.pink);
export const useGround = () => use(Ground);

export const font = {
  title: 'Gabarito_800ExtraBold',
  heading: 'Gabarito_700Bold',
  body: 'Figtree_400Regular',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
};
