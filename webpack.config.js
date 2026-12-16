const path = require('path');
const MinimizerPlugin = require('minimizer-webpack-plugin');
const webpack = require('webpack');
const ESLintPlugin = require('eslint-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');

const libraryOutput = {
  globalObject: 'this',
  library: {
    name: 'cardrendering',
    type: 'umd'
  }
};

const webPerformance = {
  maxAssetSize: 1024 * 1024,
  maxEntrypointSize: 1024 * 1024
};

const webOptimization = {
  minimize: true,
  splitChunks: false,
  runtimeChunk: false,
  minimizer: [
    new MinimizerPlugin({
      extractComments: false
    })
  ]
};

const webExternals = {
  'pixi.js': {
    root: 'PIXI',
    commonjs: 'pixi.js',
    commonjs2: 'pixi.js',
    amd: 'pixi.js'
  }
};

function createBabelRule(targets) {
  return {
    test: /\.js$/,
    include: path.resolve(__dirname, 'src'),
    use: {
      loader: 'babel-loader',
      options: {
        presets: [[
          '@babel/preset-env',
          targets ? { targets } : {}
        ]]
      }
    }
  };
}

function createWebPlugins(extraPlugins = []) {
  return [
    new webpack.optimize.LimitChunkCountPlugin({
      maxChunks: 1,
    }),
    new ESLintPlugin(),
    ...extraPlugins
  ];
}

function createWebConfig({ name, outputPath, clean = false, extraPlugins = [] }) {
  return {
    name,
    entry: './src/lib/index.js',
    mode: 'production',
    target: 'web',
    cache: {
      type: 'filesystem'
    },
    module: {
      rules: [createBabelRule()]
    },
    output: {
      clean,
      filename: 'cardrendering.js',
      ...libraryOutput,
      path: outputPath,
    },
    plugins: createWebPlugins(extraPlugins),
    externals: webExternals,
    performance: webPerformance,
    optimization: webOptimization
  };
}

const nodeConfig = {
  name: 'node',
  entry: './src/lib/index.js',
  mode: 'production',
  target: 'node',
  cache: {
    type: 'filesystem'
  },
  externalsPresets: {
    node: true
  },
  module: {
    rules: [createBabelRule({ node: 'current' })]
  },
  output: {
    // Do not remove the browser bundle, generated in the same folder
    clean: {keep: /^cardrendering\.js$/},
    filename: 'cardrendering.node.js',
    ...libraryOutput,
    path: path.resolve(__dirname, 'dist')
  },
  plugins: [
    new ESLintPlugin()
  ],
  externals: {
    'canvas': 'canvas',
    'pixi.js': '@pixi/node'
  },
  optimization: {
    minimize: false
  }
};

const browserConfig = createWebConfig({
  name: 'browser',
  outputPath: path.resolve(__dirname, 'dist')
});

const exampleConfig = createWebConfig({
  name: 'example',
  outputPath: path.resolve(__dirname, 'example', 'dist'),
  clean: true,
  extraPlugins: [
    new HtmlWebpackPlugin({
      title: 'JS Card Rendering',
      template: 'example/index.html',
      filename: 'index.html',
      scriptLoading: 'blocking',
      inject: false,
      pixiScriptPath: '../../node_modules/pixi.js/dist/pixi.min.js'
    })
  ]
});

module.exports = [nodeConfig, browserConfig, exampleConfig];