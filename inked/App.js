import React from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import RootNavigator from './src/navigation/RootNavigator';
import { EditorialThemeProvider, useEditorialTheme } from './src/editorial/theme';

function AppNavigation() {
  const { isDark, colors } = useEditorialTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, primary: colors.accent, background: colors.background,
    card: colors.card, text: colors.ink, border: colors.border } };
  return <NavigationContainer theme={theme}><RootNavigator /></NavigationContainer>;
}

const App = () => {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <EditorialThemeProvider><AppNavigation /></EditorialThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
};

export default App;
