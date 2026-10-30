// Components render vector icons through a font file that Jest's asset
// registry does not provide. The glyphs are decorative in tests, so render an
// empty element instead of letting expo-font try to load the asset.
jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react') as typeof import('react');
  return {
    __esModule: true,
    default: () => React.createElement(React.Fragment),
  };
});

// AsyncStorage ships a native module that Jest cannot load; its documented
// in-memory mock keeps storage-backed preferences testable.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
