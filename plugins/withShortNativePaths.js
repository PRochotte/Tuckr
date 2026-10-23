// Windows cannot create folders past 248 characters, and the app's C++ object paths embed both the
// build folder and the full source path. Moving the build folder from android/app/.cxx to a short
// folder next to the project keeps them under the limit.
const { withAppBuildGradle } = require('expo/config-plugins');

const BLOCK = '    externalNativeBuild { cmake { buildStagingDirectory = file("${rootDir}/../.c") } }\n';

module.exports = function withShortNativePaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('buildStagingDirectory')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(/\nandroid \{\n/, (m) => `${m}${BLOCK}`);
    }
    return cfg;
  });
};
