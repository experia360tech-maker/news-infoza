import React, { useEffect } from 'react';
import {
  StyleSheet,
  StatusBar,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Wordmark } from '../../editorial/components';
import { useEditorialTheme } from '../../editorial/theme';

const SplashScreen = ({ navigation }) => {
  const { colors, isDark } = useEditorialTheme();
  const [logoScale] = React.useState(() => new Animated.Value(0.8));
  const [logoOpacity] = React.useState(() => new Animated.Value(0));
  const [exitOpacity] = React.useState(() => new Animated.Value(1));

  useEffect(() => {
    // Short, direct animation
    Animated.parallel([
      Animated.timing(logoScale, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();

    const checkOnboarding = async () => {
      try {
        const hasLaunched = await AsyncStorage.getItem('hasLaunched');
        setTimeout(() => {
          Animated.timing(exitOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
            if (hasLaunched === 'true') {
              navigation.replace('Main');
            } else {
              navigation.replace('OnboardingCarousel');
            }
          });
        }, 1000); // Short display time
      } catch (err) {
        setTimeout(() => navigation.replace('OnboardingCarousel'), 1000);
      }
    };

    checkOnboarding();
  }, [navigation]);

  return (
    <Animated.View style={[styles.container, { opacity: exitOpacity, backgroundColor: colors.background }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      <Animated.View
        style={[
          styles.logoWrap,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      >
        <Wordmark />
      </Animated.View>
    </Animated.View>
  );
};

export default SplashScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoWrap: { 
    alignItems: 'center', 
  },
});
