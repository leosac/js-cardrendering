import {describe, expect, jest, test} from '@jest/globals';

jest.mock('pixi.js', () => ({}));
jest.mock('./fieldFactory', () => ({
    createFingerprintField: jest.fn(),
    createCircleShapeField: jest.fn(),
    createPictureField: jest.fn(),
    createQRCodeField: jest.fn(),
    createRectangleShapeField: jest.fn(),
    createTextField: jest.fn(),
    createBarcodeField: jest.fn(),
    createPDF417Field: jest.fn(),
    createDatamatrixField: jest.fn()
}));

import Fields from './fields';

describe('fields.js', () => {
    describe('resolveMacros', () => {
        var fields = new Fields(undefined);
        test('should not perform transformation', () => {
            expect(fields.resolveMacros("basic test")).toBe("basic test");
        });
        test('test $CONTAINS macro on success', () => {
            expect(fields.resolveMacros("$CONTAINS(A,Test A or B,Success)")).toBe("Success");
        });
        test('test $CONTAINS macro on error', () => {
            expect(fields.resolveMacros("$CONTAINS(C,Test A or B,Success,Error)")).toBe("Error");
        });
        test('test $CONTAINS macro on success with variable', () => {
            expect(fields.resolveMacros("$CONTAINS(A,%%MyField,Success)", {myfield: "Test A or B"})).toBe("Success");
        });
        test('test $TIMESTAMP macro', () => {
            expect(fields.resolveMacros("$TIMESTAMP(2023/01/01)")).toBe(1672531200);
        });
        test('test $EXPLODE macro with variable', () => {
            expect(fields.resolveMacros("$EXPLODE(1,%%MyField)", {myfield: "AA,BB,CC,DD"})).toBe("BB");
        });
    });

    describe('applyConditionalRenderings', () => {
        var fields = new Fields(undefined);

        test('should apply conditionalRenderingEntries with propertyValue', () => {
            const options = {
                value: 'toto',
                color: 0,
                conditionalRenderingEntries: [
                    {
                        condition: 'toto',
                        targetProperty: 'color',
                        propertyValue: 'blue'
                    }
                ]
            };

            fields.applyConditionalRenderings(options);
            expect(options.color).toBe('blue');
        });

        test('should apply ConditionalRenderings with value', () => {
            const options = {
                value: 'toto',
                fontStyle: 'Normal',
                ConditionalRenderings: [
                    {
                        condition: 'toto',
                        targetProperty: 'fontStyle',
                        value: 'Bold'
                    }
                ]
            };

            fields.applyConditionalRenderings(options);
            expect(options.fontStyle).toBe('Bold');
        });

        test('should support dotted targetProperty paths', () => {
            const options = {
                value: 'toto',
                border: {
                    color: 0
                },
                conditionalRenderingEntries: [
                    {
                        condition: 'toto',
                        targetProperty: 'border.color',
                        propertyValue: 255
                    }
                ]
            };

            fields.applyConditionalRenderings(options);
            expect(options.border.color).toBe(255);
        });

        test('should support regex condition with isRegex', () => {
            const options = {
                value: 'VIP-1234',
                color: '#000000',
                conditionalRenderingEntries: [
                    {
                        condition: '^VIP-\\d+$',
                        isRegex: true,
                        targetProperty: 'color',
                        propertyValue: '#0055ff'
                    }
                ]
            };

            fields.applyConditionalRenderings(options);
            expect(options.color).toBe('#0055ff');
        });

        test('should keep default regex behavior (case-sensitive)', () => {
            const options = {
                value: 'vip',
                fontStyle: 'Normal',
                conditionalRenderingEntries: [
                    {
                        condition: '^VIP$',
                        isRegex: true,
                        targetProperty: 'fontStyle',
                        propertyValue: 'Bold'
                    }
                ]
            };

            fields.applyConditionalRenderings(options);
            expect(options.fontStyle).toBe('Normal');
        });

        test('should ignore invalid regex condition', () => {
            const options = {
                value: 'VIP',
                color: '#000000',
                conditionalRenderingEntries: [
                    {
                        condition: '[invalid',
                        isRegex: true,
                        targetProperty: 'color',
                        propertyValue: '#0055ff'
                    }
                ]
            };

            fields.applyConditionalRenderings(options);
            expect(options.color).toBe('#000000');
        });
    });
});