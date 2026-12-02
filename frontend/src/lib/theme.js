import { createContext, useContext } from 'react';

// Periodo del tema natalizio in modalità automatica: dal 1° dicembre al 6 gennaio.
export function isXmasSeason(date = new Date()) {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

// Giorni mancanti a Natale (0 il 25 dicembre), null fuori dal periodo dell'attesa.
export function daysToChristmas(date = new Date()) {
  if (date.getMonth() !== 11 || date.getDate() > 25) return null;
  return 25 - date.getDate();
}

// Colore della barra di stato del telefono per ogni tema (uguale a --color-page).
export const THEME_COLORS = {
  default:      '#F3F5F1',
  'xmas-light': '#1F5A43',
  'xmas-dark':  '#0E1A2B',
};

// { xmas: bool, dark: bool }: lo leggono i componenti che calcolano colori in JS.
export const ThemeContext = createContext({ xmas: false, dark: false });
export const useTheme = () => useContext(ThemeContext);
