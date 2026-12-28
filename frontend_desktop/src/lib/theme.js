// Light by default; the choice is remembered on this device.
export const isDark = () => localStorage.getItem('theme') === 'dark';

export const applyTheme = () => document.documentElement.classList.toggle('dark', isDark());

export function setDark(on) {
  localStorage.setItem('theme', on ? 'dark' : 'light');
  applyTheme();
}
