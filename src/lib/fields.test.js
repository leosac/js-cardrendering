import {describe, expect, jest, test} from '@jest/globals';

jest.mock('pixi.js', () => ({}));
jest.mock('./fieldFactory', () => ({
    createFingerprintField: jest.fn(),
    createCircleShapeField: jest.fn(),
    createTriangleShapeField: jest.fn(),
    createPolygonShapeField: jest.fn(),
    createLineShapeField: jest.fn(),
    createPictureField: jest.fn(),
    createQRCodeField: jest.fn(),
    createRectangleShapeField: jest.fn(),
    createTextField: jest.fn(),
    createBarcodeField: jest.fn(),
    createPDF417Field: jest.fn(),
    createDatamatrixField: jest.fn()
}));

import Fields from './fields';
import * as factory from './fieldFactory';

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

            const original = JSON.stringify(options);
            const rendered = fields.applyConditionalRenderings(options);
            expect(JSON.stringify(options)).toBe(original);
            expect(rendered.color).toBe('blue');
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

            const original = JSON.stringify(options);
            const rendered = fields.applyConditionalRenderings(options);
            expect(JSON.stringify(options)).toBe(original);
            expect(rendered.fontStyle).toBe('Bold');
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

            const original = JSON.stringify(options);
            const rendered = fields.applyConditionalRenderings(options);
            expect(JSON.stringify(options)).toBe(original);
            expect(rendered.border.color).toBe(255);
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

            const original = JSON.stringify(options);
            const rendered = fields.applyConditionalRenderings(options);
            expect(JSON.stringify(options)).toBe(original);
            expect(rendered.color).toBe('#0055ff');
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

            const original = JSON.stringify(options);
            const rendered = fields.applyConditionalRenderings(options);
            expect(JSON.stringify(options)).toBe(original);
            expect(rendered.fontStyle).toBe('Normal');
        });

        test('should ignore invalid regex condition', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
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

            const original = JSON.stringify(options);
            const rendered = fields.applyConditionalRenderings(options);
            expect(JSON.stringify(options)).toBe(original);
            expect(rendered.color).toBe('#000000');
            expect(warn).toHaveBeenCalled();
            warn.mockRestore();
        });
    });

    test('handles nested conditional assignments and nonmatching rules', () => {
        const fields = new Fields();
        const options = {value: 42, border: null, conditionalRenderings: [
            null, {condition: 42}, {condition: '42', targetProperty: 'border.color', value: 'blue'},
            {condition: null, targetProperty: 'color', value: 'red'}
        ]};
        expect(fields.applyConditionalRenderings(options)).toMatchObject({border: {color: 'blue'}});
        expect(options.color).toBeUndefined();
        expect(fields.isConditionalRenderingMatch(null, 'null', true)).toBe(false);
    });

    test('moves the options and the position of a field along both axes', () => {
        const fields = new Fields({data: {grid: {step: 1}}});
        const field = {options: {x: 10, y: 20}, position: {x: 10, y: 20}};
        fields.moveField(field, 3, 0);
        expect(field.options).toEqual({x: 13, y: 20});
        fields.moveField(field, 0, -5);
        expect(field.options).toEqual({x: 13, y: 15});
        expect(field.position).toEqual({x: 13, y: 15});
        expect(field.moved).toBe(true);
    });

    test('pastes at the mouse position whatever the scale', async () => {
        const fields = new Fields({data: {grid: {scale: 2}}, graphics: {card: {x: 50, y: 50}}});
        fields.pasteField = jest.fn();
        const canvas = {width: 400, height: 300, getBoundingClientRect: () => ({left: 10, top: 20, width: 400, height: 300})};
        await fields.pasteFieldAtMousePos({clientX: 310, clientY: 220}, canvas);
        expect(fields.pasteField).toHaveBeenCalledWith(100, 50);
    });

    test.each([
        ['at the given position, keeping their layout', 100, 50, [{x: 100, y: 80}, {x: 140, y: 50}]],
        ['at their original position', -1, -1, [{x: -1, y: -1}, {x: -1, y: -1}]]
    ])('pastes several fields %s', async (_, x, y, positions) => {
        const clipboard = [{type: 'label', x: 10, y: 40}, {type: 'label', x: 50, y: 10}];
        const card = {data: {fields: {clipboard}}, handleOnChange: jest.fn()};
        const fields = new Fields(card);
        fields.selectField = jest.fn();
        fields.createField = jest.fn().mockResolvedValue({});
        // The keydown and paste events both trigger it
        expect(await Promise.all([fields.pasteField(x, y), fields.pasteField(x, y)])).toEqual([true, false]);
        expect(fields.createField.mock.calls).toEqual(clipboard.map((f, i) => [f, positions[i]]));
        expect(fields.selectField).toHaveBeenCalledTimes(2);
        expect(card.data.fields.clipboard).toBeNull();
    });

    test.each([
        ['%%First %%LAST', 'Jane Doe'],
        ['Hi $SUB(0,1,%%First)! $UPP(%%Last, %%First)', 'Hi J! DOE, JANE'],
        ['$LOW(%%Last)', 'doe'],
        ['$EXPLODE(1,;,%%List)', 'b'],
        ['$EXPLODE(1,,,%%Csv)', 'y'],
        ['$CONTAINS(VIP,%%Level,%%First,no)', 'Jane'],
        ['$TIMESTAMP(2023/06/15)', 1686787200],
        ['$TIMESTAMP(2023-06-15 10:00)', 1686823200],
        ['at $TIMESTAMP(nope)', 'at '],
        ['%%Zero', '0'],
        // Card data is not interpreted
        ['%%Evil', '$UPP(%%First)'],
        ['$LOW(%%Evil)', '$upp(%%first)']
    ])('resolves %s', (input, expected) => {
        expect(new Fields(undefined).resolveMacros(input, {
            first: 'Jane', last: 'Doe', list: 'a;b', csv: 'x,y', level: 'VIP', zero: 0, evil: '$UPP(%%First)'
        })).toBe(expected);
    });

    test('distributes fields evenly and leaves locked ones in place', () => {
        const field = (x, width, locked) => ({options: {x, y: 0, width, height: 1, locked}, position: {x, y: 0}});
        const selected = [field(100, 20), field(0, 10), field(12, 30)];
        const card = {data: {fields: {selected}}, handleOnChange: jest.fn()};
        new Fields(card).distributeSelectedField('horizontal');
        expect(selected.map(f => f.options.x)).toEqual([100, 0, 40]);
        expect(selected[2].position.x).toBe(40);
        selected[2] = field(12, 30, true);
        new Fields(card).distributeSelectedField('horizontal');
        expect(selected[2].options.x).toBe(12);
        card.data.fields.selected = selected.slice(0, 2);
        new Fields(card).distributeSelectedField('horizontal');
        expect(card.handleOnChange).toHaveBeenCalledTimes(2);
    });

    test('resolves variables, substrings and missing macro results', () => {
        const fields = new Fields();
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        expect(fields.resolveMacros('Hello %%NAME', {name: 'Alice'})).toBe('Hello Alice');
        expect(fields.resolveMacros('Hello %%MISSING', {})).toBe('Hello ');
        expect(fields.resolveMacros('$SUB(1,3,%%name)', {name: 'Alice'})).toBe('lic');
        expect(fields.resolveMacros('$EXPLODE(4,%%name)', {name: 'a,b'})).toBe('');
        expect(fields.resolveMacros('$UNKNOWN(x)')).toBe('$UNKNOWN(x)');
        expect(warn).toHaveBeenCalledTimes(2);
        warn.mockRestore();
    });

    test.each([
        ['label', 'createTextField'],
        ['picture', 'createPictureField'],
        ['barcode', 'createBarcodeField'],
        ['pdf417', 'createPDF417Field'],
        ['datamatrix', 'createDatamatrixField'],
        ['qrcode', 'createQRCodeField'],
        ['rectangle', 'createRectangleShapeField'],
        ['circle', 'createCircleShapeField'],
        ['triangle', 'createTriangleShapeField'],
        ['polygon', 'createPolygonShapeField'],
        ['line', 'createLineShapeField'],
        ['fingerprint', 'createFingerprintField']
    ])('creates %s fields with positioned, conditional options', async (type, factoryName) => {
        const child = {on: jest.fn().mockReturnThis()};
        factory[factoryName].mockReturnValueOnce(child);
        const card = {
            data: {designmode: false, grid: {scale: 2}, card: {layout: {dpi: 300}}},
            graphics: {card: {addChild: jest.fn()}},
            options: {}, sortByZIndex: jest.fn(), handleOnChange: jest.fn()
        };
        const fields = new Fields(card);
        const result = await fields.createField({
            type, value: 'VIP',
            conditionalRenderingEntries: [{condition: 'VIP', targetProperty: 'color', value: '#123456'}]
        }, {x: 4.4, y: 7.6});
        expect(result).toBe(child);
        expect(factory[factoryName]).toHaveBeenCalledWith(
            expect.objectContaining({type, x: 4, y: 8, color: '#123456'}),
            ...(['label', 'picture', 'barcode', 'pdf417', 'datamatrix', 'qrcode'].includes(type)
                ? [type === 'label' ? 2 : type === 'picture' ? undefined : 300] : []),
            ...(['qrcode', 'picture', 'barcode'].includes(type) ? [2] : []),
            ...(type === 'line' ? [false] : [])
        );
        expect(card.graphics.card.addChild).toHaveBeenCalledWith(child);
        expect(card.handleOnChange).toHaveBeenCalled();
    });
});