import {beforeEach, describe, expect, jest, test} from '@jest/globals';
import * as PIXI from 'pixi.js';
import CardRenderer from './cardrenderer';

jest.mock('pixi.js', () => require('./__mocks__/pixi'));

function makeRenderer(options = {}) {
    const renderer = {resize: jest.fn(), render: jest.fn(), canvas: {width: 200, height: 100}};
    return new CardRenderer({renderer, grid: {ruler: false}, ...options});
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('card rendering', () => {
    test('creates a stage with portrait dimensions, background, fields and grid', async () => {
        const onFieldAdded = jest.fn();
        const card = makeRenderer({onFieldAdded, grid: {ruler: false, enabled: true, rows: 2, columns: 2}});
        await card.createCardStage({size: 'cr80', orientation: 'portrait', dpi: 100}, {
            background: {color: '#123456'},
            fields: [{type: 'rectangle', name: 'box', x: 4, y: 5, width: 20, height: 10}]
        });

        expect(card.data.card.width).toBe(213);
        expect(card.data.card.height).toBe(338);
        expect(card.graphics.renderer.resize).toHaveBeenCalledWith(215, 340);
        expect(card.graphics.grid.children).toHaveLength(4);
        expect(onFieldAdded).toHaveBeenCalledTimes(1);
        expect(card.getTemplate()).toEqual({
            background: {color: '#123456'},
            fields: [expect.objectContaining({type: 'rectangle', name: 'box', x: 4, y: 5})]
        });
        expect(JSON.parse(card.toJson())).toEqual(card.getTemplate());
        expect(card.animateOnce()).toBe(true);
        expect(card.graphics.renderer.render).toHaveBeenCalledWith(card.graphics.stage);

        // Redrawn with other rows and columns: the previous grid is removed
        const previous = card.graphics.grid;
        card.data.grid.rows = 3;
        card.data.grid.columns = 1;
        card.features.grid.drawGrid();
        expect(card.graphics.grid.children).toHaveLength(3);
        expect(card.graphics.stage.children).not.toContain(previous);
        expect(card.graphics.stage.children.filter(child => child === card.graphics.grid)).toHaveLength(1);

        card.features.grid.cleanGrid();
        expect(card.graphics.grid).toBeNull();
    });

    test('uses fallback size, fits a narrow canvas and forwards interaction events', async () => {
        const down = jest.fn(), up = jest.fn(), move = jest.fn(), error = jest.fn();
        const card = makeRenderer({
            canvas: {parentNode: {offsetWidth: 100}},
            interaction: true, onCardClickDown: down, onCardClickUp: up, onCardMouseMove: move, onError: error,
            grid: {ruler: true}
        });
        await card.createCardStage({size: 'unknown', orientation: 'landscape', dpi: 100}, {
            background: {}, fields: [{type: 'unknown'}]
        });
        expect(card.data.card.layout.size).toBe('cr80');
        expect(card.data.grid.ruler).toBe(false);
        expect(card.graphics.renderer.resize.mock.calls[0][0]).toBeCloseTo(100);
        expect(error).toHaveBeenCalledWith('errorDuringFieldGeneration');
        const event = {};
        card.graphics.card.events.mousedown(event);
        card.graphics.card.events.touchend(event);
        card.graphics.card.events.mousemove(event);
        expect(down).toHaveBeenCalledWith(event, card);
        expect(up).toHaveBeenCalledWith(event, card);
        expect(move).toHaveBeenCalledWith(event, card, undefined, undefined);
    });

    test('draws rulers and safety area and passes rulers to pointer handler', async () => {
        const move = jest.fn();
        const card = makeRenderer({interaction: true, onCardMouseMove: move, grid: {ruler: true}});
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 10, assets: {safetyarea: true}}, {background: {}});
        // Card, both rulers and the layout guides, which are not part of the card itself
        expect(card.graphics.stage.children).toHaveLength(4);
        expect(card.graphics.card.children.includes(card.graphics.assets)).toBe(false);
        expect(card.graphics.assets.children[0].roundRect.mock.calls[0][0]).toBeCloseTo(1.25);
        card.graphics.card.events.touchmove('event');
        expect(move).toHaveBeenCalledWith('event', card, expect.any(PIXI.Container), expect.any(PIXI.Container));
    });

    test.each([
        [3, sprite => { expect(sprite.width).toBe(338); expect(sprite.height).toBe(213); }],
        [2, sprite => { expect(sprite.x).toBe(169); expect(sprite.y).toBe(106.5); }],
        [4, sprite => { expect(sprite.scale.x).toBeCloseTo(3.38); expect(sprite.scale.y).toBeCloseTo(3.38); }]
    ])('places a background image with layout %s', async (layout, check) => {
        const imageParser = PIXI.Assets.loader.parsers[0];
        imageParser.load.mockResolvedValue(new PIXI.Texture());
        const card = makeRenderer();
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {
            background: {picture: ' data:image/png;base64,iVBORw0KGgo= ', picture_layout: layout}
        });
        expect(imageParser.load).toHaveBeenCalledWith('data:image/png;base64,iVBORw0KGgo=', expect.anything(), PIXI.Assets.loader);
        const sprite = card.graphics.card.children.find(child => child instanceof PIXI.Sprite);
        check(sprite);
        expect(sprite.options.zIndex).toBe(-1000);
    });

    test('refuses to load a background picture that is not a data URL', async () => {
        const card = makeRenderer();
        await expect(card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {
            background: {picture: 'http://169.254.169.254/latest/meta-data/', picture_layout: 3}
        })).rejects.toThrow('unsupported image source');
        expect(PIXI.Assets.load).not.toHaveBeenCalled();
        expect(PIXI.Assets.loader.parsers[0].load).not.toHaveBeenCalled();
    });

    test('updates named fields case-insensitively and resolves calculated values', async () => {
        const card = makeRenderer();
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {
            background: {},
            fields: [
                {type: 'label', name: 'name', value: 'old'},
                {type: 'label', name: 'initial', value: '$SUB(0,1,%%Name)', useMacros: true}
            ]
        });
        await card.setCardData({NAME: 'Alice'});
        const fields = card.getTemplate().fields;
        expect(fields.find(f => f.name === 'name').value).toBe('Alice');
        expect(fields.find(f => f.name === 'initial').value).toBe('A');
    });

    test('generates QR codes from their content and the card data', async () => {
        const card = makeRenderer();
        const content = {type: 'vcard', firstName: '%%FirstName', lastName: '%%LastName'};
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {
            background: {}, fields: [
                {type: 'qrcode', name: 'Contact', content},
                {type: 'qrcode', content: {type: 'phone', number: '%%Phone'}},
                {type: 'qrcode', name: 'Raw', value: 'https://www.leosac.com'}
            ]
        });
        const find = test => card.getTemplate().fields.find(test);
        const contact = () => find(f => f.name === 'Contact');
        const phone = () => find(f => f.content?.type === 'phone');
        expect(card.getTemplate().fields).toHaveLength(3);
        expect(contact().value).toContain('FN:%%FirstName %%LastName');
        expect(phone().value).toBe('tel:%%Phone');

        await card.setCardData({FirstName: 'Jane', LASTNAME: 'Doe', Phone: '12'});
        expect(contact().value).toContain('FN:Jane Doe');
        expect(contact().content).toEqual(content);
        expect(phone().value).toBe('tel:12');
        expect(find(f => f.name === 'Raw').value).toBe('https://www.leosac.com');

        await card.setCardData({FirstName: 'Jane', Contact: 'from the application'});
        expect(contact().value).toBe('from the application');
        await card.setCardData({FirstName: 'John'});
        expect(contact().value).toContain('FN:John');
        expect(phone().value).toBe('');
        expect(card.getTemplate().fields).toHaveLength(3);
    });

    const layout = {size: 'cr80', orientation: 'landscape', dpi: 100};
    const drawn = (card, name) => card.graphics.card.children.find(child => child.options?.name === name);

    test('conditional renderings follow the card data, without altering the template', async () => {
        const rule = (targetProperty, propertyValue, extra) => ({conditionalRenderingEntries: [{condition: 'Visitor', targetProperty, propertyValue, ...extra}]});
        const fields = [
            {type: 'rectangle', name: 'banner', x: 1, y: 2, color: '#000000', ...rule('isVisible', 'true', {source: 'Level'})},
            {type: 'rectangle', name: 'hidden', x: 1, y: 2, color: '#000000', ...rule('isVisible', 'false', {source: 'level'})},
            {type: 'rectangle', name: 'moved', x: 1, y: 2, color: '#000000', ...rule('xPosition', '50', {source: 'Level'})},
            {type: 'label', name: 'Level', value: 'Staff', x: 0, y: 0, color: '#000000', ...rule('color', '#ff0000')},
            {type: 'rectangle', name: 'badge', x: 1, y: 2, color: '#000000', ...rule('color', '#00ff00', {source: 'Level', condition: '^Vis', isRegex: true})}
        ];
        const card = makeRenderer();
        await card.createCardStage(layout, {background: {}, fields: JSON.parse(JSON.stringify(fields))});
        const state = () => [drawn(card, 'banner').visible, drawn(card, 'hidden').visible, drawn(card, 'moved').position.x];
        expect(state()).toEqual([false, true, 1]);

        await card.setCardData({LEVEL: 'Visitor'});
        expect(state()).toEqual([true, false, 50]);
        for (const name of ['banner', 'hidden', 'moved', 'Level', 'badge']) {
            expect(drawn(card, name).options).toMatchObject({x: fields.find(f => f.name === name).x, color: '#000000'});
            expect(drawn(card, name).options).not.toHaveProperty('isVisible');
        }
        expect(drawn(card, 'badge').children[0].fill).toHaveBeenCalledWith({color: 0x00ff00, alpha: 1});

        await card.setCardData({});
        expect(drawn(card, 'Level').options.value).toBe('Staff');
        expect(state()).toEqual([false, true, 1]);
        expect(drawn(card, 'badge').children[0].fill).toHaveBeenCalledWith({color: 0, alpha: 1});
    });

    test('hidden and moved fields can still be edited in an editor', async () => {
        const card = makeRenderer({interaction: true});
        await card.createCardStage(layout, {background: {}, fields: [
            {type: 'rectangle', name: 'a', x: 1, y: 2, opacity: 0.8, conditionalRenderingEntries: [
                {source: 'Level', condition: 'A', targetProperty: 'isVisible', propertyValue: 'false'},
                {source: 'Level', condition: 'A', targetProperty: 'xPosition', propertyValue: '9'}
            ]},
            {type: 'label', name: 'Level', value: 'A', x: 0, y: 0}
        ]});
        expect(drawn(card, 'a').visible).not.toBe(false);
        expect(drawn(card, 'a')).toMatchObject({alpha: 0.3, restingAlpha: 0.3});
        expect(drawn(card, 'a').position.x).toBe(1);

        // Changing the tested field draws the others again
        card.features.fields.selectField(drawn(card, 'Level'));
        await card.features.fields.updateField({value: 'B'});
        expect(drawn(card, 'a').alpha).toBe(0.8);
    });

    test('fields with the same z-index keep the order of the template', async () => {
        const card = makeRenderer();
        const names = () => card.getTemplate().fields.map(f => f.name);
        await card.createCardStage(layout, {background: {}, fields: [
            {type: 'picture', name: 'photo'}, {type: 'barcode', name: 'code'}, {type: 'label', name: 'text', value: 'a'},
            {type: 'picture', name: 'logo'}, {type: 'rectangle', name: 'behind', zIndex: -1}
        ]});
        expect(names()).toEqual(['behind', 'photo', 'code', 'text', 'logo']);
        await card.setCardData({photo: 'data:image/png;base64,AA==', text: 'b'});
        expect(names()).toEqual(['behind', 'photo', 'code', 'text', 'logo']);
    });

    test('each card starts from the macros of the template', async () => {
        const card = makeRenderer();
        await card.createCardStage(layout, {background: {}, fields: [
            {type: 'label', name: 'full', value: '%%First %%Last', useMacros: true}, {type: 'label', value: 'Hi %%First', useMacros: true}
        ]});
        const values = () => card.getTemplate().fields.map(f => f.value).sort();
        await card.setCardData({First: 'Jane', Last: 'Doe'});
        expect(values()).toEqual(['Hi Jane', 'Jane Doe']);
        await card.setCardData({First: 'John', Last: 'Smith'});
        expect(values()).toEqual(['Hi John', 'John Smith']);
    });

    test('nested macros format the dates and the data of each card', async () => {
        jest.useFakeTimers({now: new Date(2026, 11, 22, 9, 0)});
        try {
            const card = makeRenderer();
            await card.createCardStage(layout, {background: {}, fields: [
                {type: 'label', name: 'issued', value: '$DATE(DD/MM/YYYY)', useMacros: true},
                {type: 'label', name: 'expiry', value: 'Valid until $DATE(DD/MM/YYYY,$ADDDATE(2,years,%%IssueDate))', useMacros: true},
                {type: 'label', name: 'holder', value: '$PROPER(%%FirstName) $UPP(%%LastName) ($INITIALS(%%FirstName %%LastName))', useMacros: true},
                {type: 'label', name: 'number', value: '$PAD(8,0,$HEX2DEC(%%Uid))', useMacros: true},
                {type: 'label', name: 'dept', value: 'Department: $DEFAULT(-,$TRIM(%%Department))', useMacros: true}
            ]});
            const value = name => card.getTemplate().fields.find(f => f.name === name).value;
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
            await card.setCardData({IssueDate: '2026-02-29', FirstName: 'jean-pierre', LastName: 'Dupont', Uid: 'FF', Department: '  '});
            // Not a date: no expiry date rather than a wrong one
            expect(value('expiry')).toBe('Valid until ');
            expect(warn).toHaveBeenCalled();
            warn.mockRestore();
            expect(value('issued')).toBe('22/12/2026');
            expect(value('holder')).toBe('Jean-Pierre DUPONT (JPD)');
            expect(value('number')).toBe('00000255');
            expect(value('dept')).toBe('Department: -');

            await card.setCardData({IssueDate: '2026-01-31', FirstName: 'ANNE', LastName: 'Martin', Uid: '$UPP(x)', Department: 'Sales'});
            expect(value('expiry')).toBe('Valid until 31/01/2028');
            expect(value('holder')).toBe('Anne MARTIN (AM)');
            expect(value('number')).toBe('00000000');
            expect(value('dept')).toBe('Department: Sales');
        } finally {
            jest.useRealTimers();
        }
    });

    test('setCardData reports the fields which would not be printed as expected', async () => {
        PIXI.Assets.loader.parsers[0].load.mockResolvedValue(new PIXI.Texture());
        const card = makeRenderer();
        // The mocked texts are always 20 pixels wide
        const label = (name, width, extra) => ({type: 'label', name, value: '', width, height: 20, autoSize: false, ...extra});
        await card.createCardStage(layout, {background: {}, fields: [
            label('LastName', 10),
            label('Shrunk', 10, {scaleFont: 'exceed'}),
            label('Grows', 10, {autoSize: true}),
            label('Fits', 30, {required: true}),
            label('Holder', 30, {value: '%%First %%Last', useMacros: true, required: true}),
            {type: 'picture', name: 'Photo', value: 'data:image/png;base64,AAAA', width: 80, height: 100, required: true},
            {type: 'barcode', name: 'Code', fontFamily: 'ean13', value: '590123412345', width: 100, height: 40},
            label('Escort', 30, {required: true, conditionalRenderingEntries: [{source: 'Level', condition: 'Visitor', targetProperty: 'isVisible', propertyValue: 'true'}]}),
            {type: 'rectangle', width: 10, height: 10}
        ]});
        const error = jest.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const report = await card.setCardData({LastName: 'Dupont-Durand', Shrunk: 'Dupont-Durand', Grows: 'Dupont-Durand', Fits: '  ', Code: 'ABC', Level: 'Staff'});
            expect(report.overflow).toEqual([{name: 'LastName', type: 'label', index: 0, value: 'Dupont-Durand', printed: ''}]);
            expect(report.missing).toEqual([
                {name: 'Fits', type: 'label', index: 3},
                {name: 'Holder', type: 'label', index: 4},
                // Its template picture would be printed
                {name: 'Photo', type: 'picture', index: 5}
            ]);
            expect(report.errors).toEqual([{name: 'Code', type: 'barcode', index: 6, error: expect.any(String)}]);

            // A complete card, the escort mention shown
            const valid = await card.setCardData({LastName: '', Fits: 'a', First: 'Jane', Photo: 'data:image/png;base64,BBBB', Level: 'Visitor', Escort: 'Yes'});
            expect(valid).toEqual({overflow: [], missing: [], errors: []});

            // Shown and empty
            expect((await card.setCardData({Fits: 'a', First: 'Jane', Photo: 'data:image/png;base64,BBBB', Level: 'Visitor'})).missing)
                .toEqual([{name: 'Escort', type: 'label', index: expect.any(Number)}]);

            // A picture which cannot be loaded is drawn blank
            const picture = await card.setCardData({Fits: 'a', First: 'Jane', Photo: 'not a picture'});
            expect(picture.errors).toEqual([{name: 'Photo', type: 'picture', index: expect.any(Number), error: expect.stringContaining('unsupported image source')}]);
        } finally {
            error.mockRestore();
        }
    });

    test('a template without issue gives an empty report', async () => {
        const card = makeRenderer();
        await card.createCardStage(layout, {background: {}, fields: [{type: 'label', name: 'a', value: 'x', width: 30, height: 20, autoSize: false}]});
        expect(await card.setCardData({})).toEqual({overflow: [], missing: [], errors: []});
    });

    test('selecting all fields leaves the card background out, so it cannot be deleted', async () => {
        const card = makeRenderer();
        await card.createCardStage(layout, {background: {color: '#ffffff'}, fields: [
            {type: 'rectangle', name: 'a', x: 10, y: 10}, {type: 'label', name: 'b', value: 'b'}
        ]});
        const background = card.graphics.card.children.filter(child => child.options?.type === undefined);
        expect(background.length).toBeGreaterThan(0);
        const fields = card.features.fields;
        fields.selectAllFields();
        expect(card.data.fields.selected.map(f => f.options.name).sort()).toEqual(['a', 'b']);
        fields.deleteField();
        expect(card.getTemplate().fields).toEqual([]);
        expect(card.graphics.card.children).toEqual(background);

        // Even if selected by other means, the background is never removed
        card.data.fields.selected.push(...background);
        fields.deleteField();
        fields.cutField();
        expect(card.graphics.card.children).toEqual(background);
    });

    test('locked fields are not moved, aligned, cut nor deleted', async () => {
        const card = makeRenderer();
        await card.createCardStage(layout, {background: {}, fields: [
            {type: 'rectangle', name: 'locked', x: 10, y: 10, locked: true}, {type: 'rectangle', name: 'free', x: 50, y: 50}
        ]});
        const fields = card.features.fields;
        const select = () => { fields.selectField(drawn(card, 'locked')); fields.selectField(drawn(card, 'free')); };
        select();
        fields.moveSelectedFields(5, 5);
        fields.alignSelectedField('right');
        expect(drawn(card, 'locked').options).toMatchObject({x: 10, y: 10});
        expect(drawn(card, 'free').options.y).toBe(55);
        fields.cutField();
        expect(card.data.fields.clipboard).toHaveLength(1);
        fields.selectField(drawn(card, 'locked'));
        fields.deleteField();
        expect(card.getTemplate().fields.map(f => f.name)).toEqual(['locked']);

        // The copy is not locked
        fields.unselectField();
        fields.selectField(drawn(card, 'locked'));
        card.data.fields.clipboard = [];
        expect(await fields.duplicateField()).toBe(true);
        expect(card.data.fields.selected).toHaveLength(1);
        expect(card.data.fields.selected[0].options).toMatchObject({name: 'locked', x: 20, y: 20});
        expect(card.data.fields.selected[0].options.locked).toBeUndefined();
        expect(card.data.fields.clipboard).toEqual([]);
        fields.unselectField();
        expect(await fields.duplicateField()).toBe(false);
    });

    test('does not scale down to zero when the canvas container is hidden', async () => {
        const card = makeRenderer({canvas: {parentNode: {offsetWidth: 0}}, grid: {ruler: true}});
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, undefined, true);
        expect(card.data.grid.scale).toBe(1);
        expect(card.data.grid.ruler).toBe(true);
        expect(card.graphics.renderer.resize.mock.calls[0][0]).toBeGreaterThan(0);
    });

    test('runs a single animation loop and allows restarting it once stopped', async () => {
        const raf = jest.fn();
        global.requestAnimationFrame = raf;
        try {
            const card = makeRenderer();
            card.animate();
            expect(raf).not.toHaveBeenCalled(); // no stage yet: loop stops immediately

            await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 10});
            card.animate();
            card.animate();
            expect(raf).toHaveBeenCalledTimes(1);
            expect(card.graphics.renderer.render).toHaveBeenCalledTimes(1);

            raf.mock.calls[0][0]();
            expect(raf).toHaveBeenCalledTimes(2);
        } finally {
            delete global.requestAnimationFrame;
        }
    });

    test('destroys owned stages but keeps an external stage', async () => {
        const owned = makeRenderer();
        expect(owned.animateOnce()).toBe(false);
        await owned.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 10});
        const stage = owned.graphics.stage;
        owned.destroy();
        expect(stage.destroy).toHaveBeenCalledWith(true);
        expect(owned.graphics.stage).toBeNull();

        const externalStage = new PIXI.Container();
        const external = makeRenderer({stage: externalStage});
        await external.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 10});
        const child = external.graphics.card;
        external.destroy(false);
        expect(child.destroy).toHaveBeenCalledWith(false);
        expect(externalStage.destroy).not.toHaveBeenCalled();
    });

    test('selects, aligns, copies, pastes and deletes fields', async () => {
        const change = jest.fn(), selection = jest.fn();
        const card = makeRenderer({onChange: change, onSelectionChanged: selection});
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {background: {}});
        const fields = card.features.fields;
        const first = await fields.createField({type: 'rectangle', x: 10, y: 20, width: 20, height: 10});
        const second = await fields.createField({type: 'rectangle', x: 50, y: 60, width: 10, height: 20});
        first.width = 20; first.height = 10;
        second.width = 10; second.height = 20;
        fields.selectField(first);
        fields.selectField(second);
        fields.selectField(first);
        expect(card.data.fields.selected).toEqual([first, second]);
        fields.alignSelectedField('right');
        expect(first.position.x).toBe(40);
        expect(second.position.x).toBe(50);
        fields.alignSelectedField('top');
        expect(second.position.y).toBe(20);
        fields.copyField();
        expect(card.data.fields.clipboard).toHaveLength(2);
        expect(card.data.fields.clipboard[0]).not.toBe(first.options);
        fields.unselectField();
        expect(card.data.fields.selected).toEqual([]);
        expect(await fields.pasteField(80, 90)).toBe(true);
        expect(card.data.fields.selected).toHaveLength(2);
        expect(card.data.fields.selected[0].options).toMatchObject({x: 80, y: 90});
        expect(await fields.pasteField(0, 0)).toBe(false);
        fields.deleteField();
        expect(card.data.fields.selected).toEqual([]);
        expect(card.getTemplate().fields).toHaveLength(2);
        expect(change).toHaveBeenCalled();
        expect(selection).toHaveBeenCalled();
    });

    test.each([
        ['left', [{x: 10, y: 20}, {x: 10, y: 60}]],
        ['bottom', [{x: 10, y: 70}, {x: 50, y: 60}]],
        ['vertical', [{x: 25, y: 20}, {x: 30, y: 60}]],
        ['horizontal', [{x: 10, y: 45}, {x: 50, y: 40}]]
    ])('aligns selected fields to %s', (alignment, expected) => {
        const card = makeRenderer();
        card.data.fields.selected = [
            {options: {x: 10, y: 20, width: 20, height: 10}, position: {x: 10, y: 20}},
            {options: {x: 50, y: 60, width: 10, height: 20}, position: {x: 50, y: 60}}
        ];
        card.features.fields.alignSelectedField(alignment);
        expect(card.data.fields.selected.map(f => f.position)).toEqual(expected);
    });

    test('recreates an updated field and preserves selection', async () => {
        const card = makeRenderer();
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {background: {}});
        const fields = card.features.fields;
        const original = await fields.createField({type: 'rectangle', x: 2, y: 3, width: 20, height: 10});
        original.width = 20; original.height = 10;
        fields.selectField(original);
        await fields.updateField({color: '#ff0000'});
        const updated = card.data.fields.selected[0];
        expect(original.destroy).toHaveBeenCalled();
        expect(updated).not.toBe(original);
        expect(updated.options.color).toBe('#ff0000');
        expect(updated.selected).toBeDefined();
    });

    test('routes field pointer events and selects only fully enclosed fields', async () => {
        const start = jest.fn(), end = jest.fn(), move = jest.fn();
        const card = makeRenderer({interaction: true, onFieldDragStart: start, onFieldDragEnd: end, onFieldDragMove: move});
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {background: {}});
        const fields = card.features.fields;
        const inside = await fields.createField({type: 'rectangle', width: 10, height: 10});
        const outside = await fields.createField({type: 'rectangle', width: 10, height: 10});
        inside.width = outside.width = 10; inside.height = outside.height = 10;
        inside.getBounds = () => ({x: 1, y: 1, width: 10, height: 10});
        outside.getBounds = () => ({x: 15, y: 15, width: 10, height: 10});
        fields.selectFieldsInArea({getBounds: () => ({x: 0, y: 0, width: 20, height: 20})});
        expect(card.data.fields.selected).toEqual([inside]);
        inside.events.touchstart('start');
        inside.events.mouseupoutside('end');
        inside.events.touchmove('move');
        expect(start).toHaveBeenCalledWith('start', card, inside);
        expect(end).toHaveBeenCalledWith('end', card, inside);
        expect(move).toHaveBeenCalledWith('move', card, inside);
    });

    test('snaps movement to grid and converts coordinate units', () => {
        const card = makeRenderer();
        const fields = card.features.fields;
        card.data.grid.step = 5;
        const field = {options: {x: 0, y: 0}, position: {x: 0, y: 0}};
        fields.moveField(field, 3, 0);
        expect(field.position).toEqual({x: 0, y: 0});
        fields.moveField(field, 5, 5);
        expect(field.position).toEqual({x: 5, y: 5});
        expect(field.options).toEqual({x: 5, y: 5});
        expect(fields.pixelToUnit(85.6, 1000, 250)).toBe(21.4);
        expect(fields.unitToPixel(85.6, 1000, 21.4)).toBe(250);
        expect(fields.getMousePos({width: 200, height: 100, getBoundingClientRect: () => ({left: 10, top: 20, width: 100, height: 50})}, {clientX: 30, clientY: 40})).toEqual({x: 40, y: 40});
    });

    test('shows and clears alignment guides for matching field edges', async () => {
        const card = makeRenderer();
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {background: {}});
        card.graphics.card.width = 338;
        card.graphics.card.height = 213;
        const fields = card.features.fields;
        const first = await fields.createField({type: 'rectangle', x: 10, y: 20, width: 20, height: 10});
        await fields.createField({type: 'rectangle', x: 10, y: 20, width: 30, height: 15});
        fields.highlightFieldPositions(first, {x: 10, y: 20});
        expect(card.graphics.highlights.length).toBeGreaterThanOrEqual(2);
        const highlights = [...card.graphics.highlights];
        fields.cleanHighlights();
        expect(card.graphics.highlights).toEqual([]);
        highlights.forEach(highlight => {
            expect(highlight.destroy).toHaveBeenCalledWith(true);
            expect(card.graphics.card.children).not.toContain(highlight);
        });
    });

    test('cuts selected fields and pastes them at canvas-relative mouse coordinates', async () => {
        const card = makeRenderer();
        await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {background: {}});
        const fields = card.features.fields;
        const field = await fields.createField({type: 'rectangle', x: 10, y: 20, width: 20, height: 10});
        field.width = 20; field.height = 10;
        fields.selectField(field);
        fields.cutField();
        expect(field.destroy).toHaveBeenCalledWith(true);
        expect(card.getTemplate().fields).toHaveLength(0);
        const canvas = {width: 200, height: 100, getBoundingClientRect: () => ({left: 0, top: 0, width: 200, height: 100})};
        await fields.pasteFieldAtMousePos({clientX: 51, clientY: 60}, canvas);
        expect(card.getTemplate().fields[0]).toMatchObject({x: 50, y: 60});
        expect(card.data.fields.selected).toHaveLength(1);
    });

    test('exports a scaled canvas without rulers', async () => {
        const drawImage = jest.fn();
        const canvas = {getContext: jest.fn().mockReturnValue({drawImage})};
        global.document = {createElement: jest.fn().mockReturnValue(canvas)};
        try {
            const card = makeRenderer();
            expect(card.createCanvas()).toBeUndefined();
            await card.createCardStage({size: 'cr80', orientation: 'landscape', dpi: 100}, {background: {}});
            expect(card.createCanvas()).toBe(canvas);
            expect(canvas).toMatchObject({width: 100, height: 50});
            expect(drawImage).toHaveBeenCalledWith(card.graphics.renderer.canvas, 0, 0, 100, 50);
        } finally {
            delete global.document;
        }
    });
});
