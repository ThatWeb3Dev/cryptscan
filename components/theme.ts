/* DOM and SVG colours come from CSS variables in globals.css. Canvas and WebGL cannot read those cheaply, so they map through C(). */
export const theme = { light: false };
const LIGHT: Record<string, string> = {
  '#ff4a4a': '#cc2222', '#ff8a3c': '#c2540a', '#f5c542': '#a87c00', '#4d9bff': '#1d63c4', '#35d583': '#0e8a4c', '#7c8185': '#6a757a',
  '#ebe8e1': '#14191b', '#060708': '#f4f6f6', '#8f9498': '#5f696e', '#9aa0a3': '#5f696e', '#12171a': '#fafbfa', '#ff6b5e': '#d0402f', '#7f868a': '#6a757a',
  '#3987e5': '#2a72c8', '#c98500': '#a87200', '#199e70': '#14835b', '#d55181': '#bf4470', '#9887ef': '#6a55cf', '#d95926': '#c9501f', '#35d58f': '#0b6e4a', '#ff8250': '#b5410f',
  'rgba(160,190,200,.07)': 'rgba(40,70,80,.1)', 'rgba(190,205,210,.3)': 'rgba(40,60,68,.42)', 'rgba(190,205,210,.13)': 'rgba(40,60,68,.2)', 'rgba(53,213,131,0)': 'rgba(14,138,76,0)', 'rgba(53,213,131,.2)': 'rgba(14,138,76,.2)',
  'rgba(200,215,220,.13)': 'rgba(40,60,68,.22)', 'rgba(200,215,220,.06)': 'rgba(40,60,68,.1)', 'rgba(200,215,220,.09)': 'rgba(40,60,68,.16)', 'rgba(235,232,225,.55)': 'rgba(20,25,27,.55)', 'rgba(6,7,8,.8)': 'rgba(244,246,246,.86)',
};
export const C = (dark: string) => theme.light ? LIGHT[dark] ?? dark : dark;
