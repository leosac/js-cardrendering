/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import * as PIXI from "pixi.js";

// Dimensions in millimeters, for a card seen in landscape.
// Safety area: keep printed content 1/8" away from the card edges.
const SAFETY_MARGIN = 3.175;
const SAFETY_RADIUS = 2;
// ISO/IEC 7816-2 contacts of a smart card chip: left/right and top/bottom of each contact, from the card edges.
const CHIP_COLUMNS = [[10.25, 12.25], [17.87, 19.87]];
const CHIP_ROWS = [[19.23, 20.93], [21.77, 23.47], [24.31, 26.01], [26.85, 28.55]];
const CHIP_PADDING = 1.2;
// ISO/IEC 7811 magnetic stripe, 0.223" from the top edge, 5/16" (tracks 1-2) or 1/2" (tracks 1-3) wide.
const MAGSTRIPE_TOP = 5.66;
const MAGSTRIPE_5TO16 = 7.94;
const MAGSTRIPE_1TO2 = 12.7;
// Luggage tag slot, centered near the top edge of the card as displayed.
const SLOT_WIDTH = 14.3;
const SLOT_HEIGHT = 3.2;
const SLOT_TOP = 3.5;

const GUIDE_ZINDEX = 10000;

/**
 * Layout guides (safety area, chip, magnetic stripe, slot): drawn over the card while designing only.
 * They are saved with the template layout, but are never fields, nor part of a printed card.
 *
 * The chip is drawn on the front side only and the magnetic stripes on the back side only,
 * when the renderer knows its side (`side` option).
 */
class Assets {
    constructor(cardside) {
        this.cardside = cardside;
    }

    drawAssets() {
        this.cleanAssets();
        const assets = this.cardside.data.card.layout.assets;
        const card = this.cardside.graphics.card;
        if (!assets || !card || !this.cardside.data.designmode || !this.cardside.graphics.stage) {
            return;
        }
        const side = this.cardside.options.side;
        const guides = [];
        if (assets.safetyarea) {
            guides.push(this.createSafetyArea());
        }
        if (assets.contactchip && side !== 'back') {
            guides.push(this.createContactChip());
        }
        if (assets.magstripe_1to2 && side !== 'front') {
            guides.push(this.createMagstripe(MAGSTRIPE_1TO2));
        }
        if (assets.magstripe_5to16 && side !== 'front') {
            guides.push(this.createMagstripe(MAGSTRIPE_5TO16));
        }
        if (assets.luggagetagslot) {
            guides.push(this.createLuggageTagSlot());
        }
        if (guides.length === 0) {
            return;
        }

        const container = new PIXI.Container();
        container.eventMode = 'none';
        container.interactiveChildren = false;
        container.options = {zIndex: GUIDE_ZINDEX};
        container.position.set(card.position.x, card.position.y);
        guides.forEach(guide => container.addChild(guide));
        this.cardside.graphics.assets = container;
        this.cardside.graphics.stage.addChild(container);
    }

    cleanAssets() {
        const container = this.cardside.graphics.assets;
        if (container) {
            if (container.parent) {
                container.parent.removeChild(container);
            }
            // Already destroyed with its previous stage
            if (!container.destroyed) {
                container.destroy(true);
            }
            this.cardside.graphics.assets = null;
        }
    }

    mmToPixel(value) {
        return value * this.cardside.data.card.layout.dpi / 25.4;
    }

    /**
     * Rectangle on the card, from a rectangle given for the card seen in landscape (in pixels).
     * In portrait, the card is turned clockwise as seen from its front, so counterclockwise as seen from its back.
     */
    toCardRect(rect) {
        const card = this.cardside.data.card;
        if (card.layout.orientation !== 'portrait') {
            return rect;
        }
        return (this.cardside.options.side === 'back') ?
            {x: rect.y, y: card.height - rect.x - rect.width, width: rect.height, height: rect.width} :
            {x: card.width - rect.y - rect.height, y: rect.x, width: rect.height, height: rect.width};
    }

    toCardRectMm(x, y, width, height) {
        return this.toCardRect({x: this.mmToPixel(x), y: this.mmToPixel(y), width: this.mmToPixel(width), height: this.mmToPixel(height)});
    }

    createSafetyArea() {
        const card = this.cardside.data.card;
        const margin = this.mmToPixel(SAFETY_MARGIN);
        const asset = new PIXI.Graphics();
        asset.roundRect(margin, margin, card.width - (2 * margin), card.height - (2 * margin), this.mmToPixel(SAFETY_RADIUS))
            .stroke({ width: 1, color: 0x7ED321 });
        return asset;
    }

    createContactChip() {
        const left = CHIP_COLUMNS[0][0] - CHIP_PADDING;
        const top = CHIP_ROWS[0][0] - CHIP_PADDING;
        const right = CHIP_COLUMNS[CHIP_COLUMNS.length - 1][1] + CHIP_PADDING;
        const bottom = CHIP_ROWS[CHIP_ROWS.length - 1][1] + CHIP_PADDING;
        const module = this.toCardRectMm(left, top, right - left, bottom - top);
        const asset = new PIXI.Graphics();
        asset.roundRect(module.x, module.y, module.width, module.height, this.mmToPixel(1))
            .fill({ color: 0xD4AF37, alpha: 0.35 })
            .stroke({ width: 1, color: 0xA8841A });
        CHIP_COLUMNS.forEach(([x1, x2]) => {
            CHIP_ROWS.forEach(([y1, y2]) => {
                const contact = this.toCardRectMm(x1, y1, x2 - x1, y2 - y1);
                asset.rect(contact.x, contact.y, contact.width, contact.height)
                    .stroke({ width: 1, color: 0xA8841A });
            });
        });
        return asset;
    }

    createMagstripe(width) {
        const card = this.cardside.data.card;
        const length = (card.layout.orientation === 'portrait') ? card.height : card.width;
        const stripe = this.toCardRect({x: 0, y: this.mmToPixel(MAGSTRIPE_TOP), width: length, height: this.mmToPixel(width)});
        const asset = new PIXI.Graphics();
        asset.rect(stripe.x, stripe.y, stripe.width, stripe.height)
            .fill({ color: 0x333333, alpha: 0.35 })
            .stroke({ width: 1, color: 0x333333 });
        return asset;
    }

    createLuggageTagSlot() {
        const card = this.cardside.data.card;
        const width = this.mmToPixel(SLOT_WIDTH);
        const height = this.mmToPixel(SLOT_HEIGHT);
        const asset = new PIXI.Graphics();
        asset.roundRect((card.width - width) / 2, this.mmToPixel(SLOT_TOP), width, height, height / 2)
            .fill({ color: 0xFFFFFF, alpha: 0.6 })
            .stroke({ width: 1, color: 0x888888 });
        return asset;
    }
}

export default Assets;
