import {expect, jest, test} from '@jest/globals';
import {createPlatformCanvas} from './canvas';

test('creates a DOM canvas with the requested dimensions', () => {
    const canvas = {};
    global.document = {createElement: jest.fn().mockReturnValue(canvas)};
    try {
        expect(createPlatformCanvas(123, 45)).toBe(canvas);
        expect(canvas).toEqual({width: 123, height: 45});
        expect(global.document.createElement).toHaveBeenCalledWith('canvas');
    } finally {
        delete global.document;
    }
});

test('uses OffscreenCanvas when the DOM is unavailable', () => {
    global.OffscreenCanvas = class {
        constructor(width, height) { this.width = width; this.height = height; }
    };
    try {
        expect(createPlatformCanvas(20, 30)).toMatchObject({width: 20, height: 30});
    } finally {
        delete global.OffscreenCanvas;
    }
});
