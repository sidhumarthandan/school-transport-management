import { Platform } from 'react-native';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';

const apiUrl =
  Platform.OS === 'android' && configuredUrl.includes('localhost')
    ? configuredUrl.replace('localhost', '10.0.2.2')
    : configuredUrl;

export const ENV = {
  API_URL: apiUrl,
  WS_URL: apiUrl.replace(/^http/, 'ws'),
};
