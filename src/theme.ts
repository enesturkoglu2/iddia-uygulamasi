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

/** Seçilebilen arka planlar ve onlara uyan tonlar. */
export const grounds = {
  blue: { name: 'Açık mavi', base: '#c9dcff', shade: '#8fb0ea', line: '#6f82ad', disabled: '#a9c4f5', disabledText: '#3d4f7c' },
  green: { name: 'Su yeşili', base: '#b9e6c9', shade: '#78bd92', line: '#5f8f72', disabled: '#93d0aa', disabledText: '#27573a' },
  pink: { name: 'Pembe', base: '#ffc2d1', shade: '#e98fa6', line: '#a8758a', disabled: '#f2a5b9', disabledText: '#7a4256' },
};
export type GroundName = keyof typeof grounds;

/** Kimse seçim yapmadıysa görünen renk; paylaşılan kart da hep bu renkte. */
export const defaultGround = grounds.blue;

export const Ground = createContext(defaultGround);
export const useGround = () => use(Ground);

export const font = {
  title: 'Gabarito_800ExtraBold',
  heading: 'Gabarito_700Bold',
  body: 'Figtree_400Regular',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
};
