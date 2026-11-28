import {describe, expect, test} from '@jest/globals';
import CardHelper from './helpers';

describe('helpers.js', () => {
    describe('getRandomHex and isHex', () => {
        test('should return true if getRandomHex() return an Hexadecimal at isHex()', () => {
            expect(CardHelper.isHex(CardHelper.getRandomHex(10))).toBe(true);
        });

        test('should return true if getRandomHex() return a Hexadecimal at isHex() with Hexadecimal length 1-32', () => {
            let work = true;
            for (let i = 1; i <= 32 && work; i++) {
                if (!CardHelper.isHex(CardHelper.getRandomHex(i))) {
                    work = false;
                    break;
                }
            }
            expect(work).toBe(true);
        });

        test('should return false if isHex() got a Object', () => {
            expect(CardHelper.isHex({"YouShouldFail": 0x1})).toBe(false);
        });

        test('filters available card sizes and retains their layout defaults', () => {
            expect(CardHelper.getLayoutSizes({cr80: true, custom: true})).toEqual([
                {value: 'cr80', label: 'cr-80', default: {rounded: true, orientation: 'landscape'}},
                {value: 'custom', label: 'custom', default: {rounded: false}}
            ]);
            expect(CardHelper.getLayoutSizes({})).toEqual([]);
        });

        test.each([
            [undefined, '1.2.3', 0],
            ['1.2.3', '1.2.3', 0],
            ['2.0.0', '1.9.9', 1],
            ['1.2.2', '1.2.3', -1]
        ])('compares version %s with %s', (current, required, expected) => {
            expect(CardHelper.checkVersion(current, required)).toBe(expected);
        });

        test('handles transparent, hex and unset values', () => {
            expect(CardHelper.getColorInt('transparent')).toBe(-1);
            expect(CardHelper.getColorInt('#ff0020')).toBe(0xff0020);
            expect(CardHelper.getColorInt('')).toBe('');
            expect(CardHelper.export_default(undefined, 'fallback')).toBe('fallback');
            expect(CardHelper.export_default('', 'fallback')).toBe('fallback');
            expect(CardHelper.export_default(0, 'fallback')).toBe(0);
        });
    });
});