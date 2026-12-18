import {describe, expect, jest, test} from '@jest/globals';
import CardRenderer from './cardrenderer';

jest.mock('pixi.js', () => require('./__mocks__/pixi'));

// 1 mm = 10 px
const DPI = 254;

async function makeCard(assets, {side, orientation = 'landscape', interaction = true} = {}) {
    const renderer = {resize: jest.fn(), render: jest.fn(), canvas: {width: 200, height: 100}};
    const card = new CardRenderer({renderer, grid: {ruler: false}, interaction, side});
    await card.createCardStage({size: 'cr80', orientation, dpi: DPI, assets}, {background: {}, fields: [
        {type: 'rectangle', name: 'box', x: 1, y: 1, width: 10, height: 10}
    ]});
    return card;
}

const guides = card => card.graphics.assets?.children ?? [];
const rect = (graphics, method = 'rect') => graphics[method].mock.calls[0];

describe('layout guides', () => {
    test('are not drawn when disabled, nor when not designing', async () => {
        expect((await makeCard(undefined)).graphics.assets).toBeUndefined();
        expect((await makeCard({safetyarea: false, contactchip: false})).graphics.assets).toBeUndefined();
        expect((await makeCard({safetyarea: true}, {interaction: false})).graphics.assets).toBeUndefined();
    });

    test('are drawn over the card, apart from its fields', async () => {
        const card = await makeCard({safetyarea: true, contactchip: true, magstripe_1to2: true, magstripe_5to16: true, luggagetagslot: true});
        const container = card.graphics.assets;
        expect(container.parent).toBe(card.graphics.stage);
        expect(container.eventMode).toBe('none');
        expect(container.position).toMatchObject({x: card.graphics.card.position.x, y: card.graphics.card.position.y});
        expect(guides(card)).toHaveLength(5);
        // The guides are neither fields nor part of the template
        expect(card.graphics.card.children.includes(container)).toBe(false);
        expect(card.getTemplate().fields.map(f => f.name)).toEqual(['box']);
        card.features.fields.selectAllFields();
        expect(card.data.fields.selected).toHaveLength(1);
    });

    test('are redrawn once, and removed when disabled', async () => {
        const card = await makeCard({safetyarea: true});
        const previous = card.graphics.assets;
        card.features.assets.drawAssets();
        expect(card.graphics.stage.children.filter(child => child === previous)).toHaveLength(0);
        expect(card.graphics.stage.children.filter(child => child === card.graphics.assets)).toHaveLength(1);
        card.data.card.layout.assets = {safetyarea: false};
        card.features.assets.drawAssets();
        expect(card.graphics.assets).toBeNull();
        expect(card.graphics.stage.children.includes(previous)).toBe(false);
    });

    test('follow ISO positions in landscape', async () => {
        const card = await makeCard({safetyarea: true, contactchip: true, magstripe_1to2: true, luggagetagslot: true});
        const [safety, chip, stripe, slot] = guides(card);
        const width = card.data.card.width, height = card.data.card.height;

        const [sx, sy, sw, sh] = rect(safety, 'roundRect');
        expect(sx).toBeCloseTo(31.75);
        expect(sy).toBeCloseTo(31.75);
        expect(sw).toBeCloseTo(width - 63.5);
        expect(sh).toBeCloseTo(height - 63.5);

        // Module around the 8 contacts, first contact C1 at 10.25 mm from the left and 19.23 mm from the top
        expect(rect(chip, 'roundRect').slice(0, 2).map(v => Math.round(v * 10) / 10)).toEqual([90.5, 180.3]);
        expect(chip.rect).toHaveBeenCalledTimes(8);
        expect(rect(chip).map(v => Math.round(v * 10) / 10)).toEqual([102.5, 192.3, 20, 17]);

        const [mx, my, mw, mh] = rect(stripe);
        expect([mx, mw]).toEqual([0, width]);
        expect(my).toBeCloseTo(56.6);
        expect(mh).toBeCloseTo(127);

        const [lx, ly, lw, lh] = rect(slot, 'roundRect');
        expect(lx + lw / 2).toBeCloseTo(width / 2);
        expect(ly).toBeCloseTo(35);
        expect(lh).toBeCloseTo(32);
    });

    test('put the chip on the front and the magnetic stripes on the back', async () => {
        const assets = {contactchip: true, magstripe_1to2: true, magstripe_5to16: true};
        expect(guides(await makeCard(assets))).toHaveLength(3);
        const front = guides(await makeCard(assets, {side: 'front'}));
        expect(front).toHaveLength(1);
        expect(front[0].rect).toHaveBeenCalledTimes(8);
        const back = guides(await makeCard(assets, {side: 'back'}));
        expect(back).toHaveLength(2);
        expect(rect(back[0])[3]).toBeCloseTo(127);
        expect(rect(back[1])[3]).toBeCloseTo(79.4);
    });

    test('turn with the card in portrait', async () => {
        const assets = {contactchip: true, magstripe_5to16: true, luggagetagslot: true};
        const front = await makeCard(assets, {side: 'front', orientation: 'portrait'});
        const width = front.data.card.width, height = front.data.card.height;
        expect(width).toBeLessThan(height);
        const [chip, frontSlot] = guides(front);
        // Turned clockwise: the chip goes to the top right
        const [cx, cy, cw, ch] = rect(chip, 'roundRect');
        expect(cx + cw).toBeCloseTo(width - 180.3);
        expect(cy).toBeCloseTo(90.5);
        expect(cw).toBeLessThan(ch + 10);
        // The slot stays centered at the top
        expect(rect(frontSlot, 'roundRect')[0] + rect(frontSlot, 'roundRect')[2] / 2).toBeCloseTo(width / 2);

        const back = await makeCard(assets, {side: 'back', orientation: 'portrait'});
        const [stripe] = guides(back);
        // Seen from the back, the stripe runs along the left edge
        const [mx, my, mw, mh] = rect(stripe);
        expect(mx).toBeCloseTo(56.6);
        expect(my).toBeCloseTo(0);
        expect(mw).toBeCloseTo(79.4);
        expect(mh).toBeCloseTo(height);
    });

    test('are removed with a shared stage', async () => {
        const card = await makeCard({safetyarea: true});
        const container = card.graphics.assets;
        card.options.stage = card.graphics.stage;
        const stage = card.graphics.stage;
        card.destroy();
        expect(stage.children.includes(container)).toBe(false);
        expect(container.destroy).toHaveBeenCalled();
    });
});
