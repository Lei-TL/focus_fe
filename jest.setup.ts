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
