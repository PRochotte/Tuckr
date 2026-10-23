// npm installs these as peer dependencies of expo-router and @expo/ui, but the app imports none of
// them. Their native codegen paths are too long for Windows builds, so they are left out of native
// autolinking.
const off = { platforms: { android: null, ios: null } };

module.exports = {
  dependencies: {
    'react-native-gesture-handler': off,
    'react-native-reanimated': off,
    'react-native-worklets': off,
  },
};
