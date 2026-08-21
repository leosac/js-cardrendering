/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/

function createDomCanvas(width, height) {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }

    if (typeof OffscreenCanvas !== 'undefined') {
        return new OffscreenCanvas(width, height);
    }

    return null;
}

function loadNodeCanvasModule() {
    try {
        return Function('return typeof require === "function" ? require("canvas") : null;')();
    } catch {
        return null;
    }
}

export function createPlatformCanvas(width, height) {
    const browserCanvas = createDomCanvas(width, height);
    if (browserCanvas) {
        return browserCanvas;
    }

    const canvasModule = loadNodeCanvasModule();
    if (canvasModule && typeof canvasModule.createCanvas === 'function') {
        return canvasModule.createCanvas(width, height);
    }

    throw new Error('Canvas rendering requires the optional "canvas" package when running outside the browser.');
}