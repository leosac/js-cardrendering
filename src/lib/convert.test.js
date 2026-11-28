import {describe, expect, test} from '@jest/globals';
import * as convert from './convert';

describe('convert.js', () => {
    describe('decimalToHexColor', () => {
        test('should return 4281CD with decimal 4358605', () => {
            expect(convert.decimalToHexColor(4358605)).toBe("#4281CD");
        });
    });
    describe('hexColorToSignedNumber', () => {
        test('should return 4358605 with decimal 4281CD', () => {
            expect(convert.hexColorToSignedNumber(Number("0x4281CD"), 0)).toBe(4358605);
        });

        test('should return 4358605 with string #4281CD', () => {
            expect(convert.hexColorToSignedNumber("#4281CD", 0)).toBe(4358605);
        });
    });

    test('converts colors including transparent and signed XML colors', () => {
        expect(convert.decimalToHexColor(0xffffff)).toBe('');
        expect(convert.decimalToHexColor('-65536')).toBe('#FF0000');
        expect(convert.hexColorToSignedNumber('invalid')).toBe(0);
        expect(convert.hexColorToSignedNumber(-1, true)).toBe(0xffffff);
        expect(convert.hexColorToSignedNumber('#FF0000', true)).toBe(-65536);
        expect(convert.hexColorToSignedNumber(-65536)).toBe(0xff0000);
    });

    test('round trips text bytes and converts physical units', () => {
        expect(convert.a2hex('A\x00z')).toBe('41007a');
        expect(convert.hex2a('41007a')).toBe('A\x00z');
        expect(convert.inchToPixel(1.25, 96)).toBe(120);
        expect(convert.pixelToInch(120, 96)).toBe(1.25);
        expect(convert.inchToMillimeter(2)).toBeCloseTo(50.8);
        expect(convert.millimeterToInch(50.8)).toBeCloseTo(2);
    });
});