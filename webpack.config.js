const path = require('path');
const webpack = require('webpack');
const ESLintPlugin = require('eslint-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');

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
    filename: 'cardrendering.node.js',
    globalObject: 'this',
    library: {
      name: 'cardrendering',
      type: 'umd'
    },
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

const browserConfig = {
  name: 'browser',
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
    filename: 'cardrendering.js',
    globalObject: 'this',
    library: {
      name: 'cardrendering',
      type: 'umd'
    },
    path: path.resolve(__dirname, 'dist'),
  },
  plugins: [
    new webpack.optimize.LimitChunkCountPlugin({
      maxChunks: 1,
    }),
    new ESLintPlugin(),
    new HtmlWebpackPlugin({
      title: 'JS Card Rendering',
      template: 'example/index.html',
      scriptLoading: 'blocking',
      inject: false
    })
  ],
  externals: {
    '@pixi/node': '@pixi/node',
    'pixi.js': 'pixi.js'
  },
  optimization: {
    minimize: false
  }
};

module.exports = [nodeConfig, browserConfig];