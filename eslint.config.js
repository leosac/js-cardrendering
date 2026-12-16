const {
    defineConfig,
} = require("eslint/config");

const globals = require("globals");
const js = require("@eslint/js");

module.exports = defineConfig([{
    extends: [js.configs.recommended],
    ignores: ["dist/**", "example/dist/**"],

    languageOptions: {
        globals: {
            ...globals.browser,
            ...globals.node,
            requestAnimationFrame: "readonly",
        },

        sourceType: "module",
        ecmaVersion: "latest",

        parserOptions: {
            ecmaFeatures: {
                modules: true,
            },
        },
    },
}]);