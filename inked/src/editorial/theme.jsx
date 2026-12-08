import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const light = {
  background: '#F8F9FA', card: '#FFFFFF', ink: '#171717', muted: '#666666',
  accent: '#BD4028', accentSoft: '#FDF0EC', border: '#E2E4E7', surface: '#F1F3F5',
};
const dark = {
  background: '#17191C', card: '#202328', ink: '#F4F5F6', muted: '#B7BDC6',
  accent: '#FF9C83', accentSoft: '#402923', border: '#363A41', surface: '#292D33',
};

const Theme = createContext(null);
const storageKey = 'inked-editorial-theme';

export function EditorialThemeProvider({ children }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey).then(value => {
      if (active && (value === 'light' || value === 'dark')) {
        setChoice(current => current ?? value);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const isDark = (choice || system) === 'dark';
  function toggleTheme() {
    const next = isDark ? 'light' : 'dark';
    setChoice(next);
    AsyncStorage.setItem(storageKey, next).catch(() => {});
  }
  return (
    <Theme.Provider value={{ colors: isDark ? dark : light, isDark, toggleTheme }}>
      {children}
    </Theme.Provider>
  );
}

export function useEditorialTheme() {
  return useContext(Theme);
}
