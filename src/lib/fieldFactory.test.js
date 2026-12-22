import {beforeEach, expect, jest, test} from '@jest/globals';
import * as PIXI from 'pixi.js';
import bwipjs from 'bwip-js';
import {
    createTextureFromDataUrl, createPictureField, createTextField, createFingerprintField,
    createRectangleShapeField, createCircleShapeField, createTriangleShapeField, createPolygonShapeField, createLineShapeField,
    createBarcodeField, createQRCodeField, createPDF417Field, createDatamatrixField
} from './fieldFactory';

jest.mock('pixi.js', () => require('./__mocks__/pixi'));
jest.mock('bwip-js', () => ({toBuffer: jest.fn(), raw: jest.fn()}));

const imageParser = PIXI.Assets.loader.parsers[0];
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

beforeEach(() => {
    jest.clearAllMocks();
});

test('normalizes image data URLs and accepts textures wrapped in resources', async () => {
    const texture = new PIXI.Texture();
    imageParser.load.mockResolvedValue({texture});
    await expect(createTextureFromDataUrl(' data:image/jpg;base64, AA \n BB ')).resolves.toBe(texture);
    expect(imageParser.load).toHaveBeenCalledWith('data:image/jpeg;base64,AABB', expect.anything(), PIXI.Assets.loader);
    expect(PIXI.Assets.load).not.toHaveBeenCalled();
    await expect(createTextureFromDataUrl('  ')).rejects.toThrow('invalid image source');
});

test.each([
    'image.png',
    '/data/repository/x.png',
    '../../etc/passwd',
    'file:///etc/passwd',
    'http://172.17.0.1:9999/red.png',
    'https://example.com/a.png',
    'blob:http://localhost/1234',
    'data:text/html;base64,PGgxPg==',
    'data:image/png,rawdata',
    'data:image/png;base64,AA==\nhttp://x',
    'data:image/png;base64,AA==#/etc/passwd'
])('rejects non data URL image source %s without loading it', async (url) => {
    await expect(createTextureFromDataUrl(url)).rejects.toThrow('unsupported image source');
    expect(PIXI.Assets.load).not.toHaveBeenCalled();
    expect(imageParser.load).not.toHaveBeenCalled();
});

test('reports data URL loading failures', async () => {
    imageParser.load.mockRejectedValueOnce(new Error('corrupted'));
    await expect(createTextureFromDataUrl(PNG)).rejects.toThrow('corrupted');
});

test('scales pictures down to fit bounds and preserves their placement', async () => {
    imageParser.load.mockResolvedValue(new PIXI.Texture(200, 100));
    const options = {value: PNG, x: 4, y: 8, rotation: 0.5, border: {width: 1, color: '#ff0000'}};
    const field = await createPictureField(options, {autoSizeImg: true, maxWidth: 100, maxHeight: 100});
    expect(field.options).toMatchObject({width: 100, height: 50});
    expect(field.position).toMatchObject({x: 4, y: 8});
    expect(field.rotation).toBe(0.5);
    expect(field.children[1].stroke).toHaveBeenCalledWith({width: 1, color: 0xff0000});
});

test('configures a picture once a pending texture finishes loading', async () => {
    const texture = new PIXI.Texture(0, 0);
    imageParser.load.mockResolvedValue(texture);
    const field = await createPictureField({value: PNG, width: 30, height: 40, x: 2, y: 3, rotation: 0, border: {width: 0}});
    expect(field.options).toBeUndefined();
    expect(texture.source.once).toHaveBeenCalledWith('update', expect.any(Function));
    texture.source.once.mock.calls[0][1]();
    expect(field.options).toMatchObject({width: 30, height: 40});
    expect(field.children).toHaveLength(2);
});

test('creates a fingerprint placeholder with the requested size and border', async () => {
    const texture = new PIXI.Texture();
    imageParser.load.mockResolvedValue(texture);
    const field = await createFingerprintField({width: 60, height: 80, x: 5, y: 10, rotation: 0, border: {width: 1, color: '#000000'}});
    expect(imageParser.load).toHaveBeenCalledWith(expect.stringMatching(/^data:image\/svg\+xml;base64,/), expect.anything(), PIXI.Assets.loader);
    expect(field.options.type).toBe('fingerprint');
    expect(field.position).toMatchObject({x: 5, y: 10});
    expect(field.children[0].texture).toBe(texture);
    expect(field.children[0]).toMatchObject({width: 60, height: 80});
    expect(field.children[1].stroke).toHaveBeenCalledWith({width: 1, color: 0});
});

test('uses a white texture if the fingerprint image cannot be loaded', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    imageParser.load.mockRejectedValue(new Error('unsupported'));
    const field = await createFingerprintField({width: 60, height: 80, x: 5, y: 10, rotation: 0, border: {width: 0}});
    expect(field.children[0].texture).toBe(PIXI.Texture.WHITE);
    expect(field.children[0]).toMatchObject({width: 60, height: 80});
    expect(error).toHaveBeenCalled();
    error.mockRestore();
});

test('uses a white texture if picture loading fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    imageParser.load.mockRejectedValue(new Error('missing'));
    const field = await createPictureField({value: PNG, width: 20, height: 30, x: 0, y: 0, rotation: 0, border: {width: 0}});
    expect(field.children[0].texture).toBe(PIXI.Texture.WHITE);
    expect(field.options).toMatchObject({width: 20, height: 30});
    expect(error).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
});

test('uses a white texture and never loads a non data URL picture value', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const field = await createPictureField({value: 'a.png', width: 20, height: 30, x: 0, y: 0, rotation: 0, border: {width: 0}});
    expect(field.children[0].texture).toBe(PIXI.Texture.WHITE);
    expect(PIXI.Assets.load).not.toHaveBeenCalled();
    expect(imageParser.load).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
});

test('applies text alignment, fill, border and font style', () => {
    const field = createTextField({
        value: 'Alice', x: 2, y: 3, width: 100, height: 40, autoSize: false,
        color: '#123456', colorFill: '#ffffff', fontStyle: 'Bold',
        align: 'MiddleCenter', wordBreak: true, rotation: 0, border: {width: 2, color: '#000000'}
    }, 2);
    const [background, text] = field.children;
    expect(text.style).toMatchObject({fill: 0x123456, fontWeight: 'Bold', wordWrap: true, wordWrapWidth: 100});
    expect(text.anchor.set).toHaveBeenCalledWith(0.5, 0.5);
    expect(text.position).toMatchObject({x: 50, y: 20});
    expect(text.resolution).toBe(2);
    expect(background.stroke).toHaveBeenCalledWith({width: 2, color: 0});
});

test.each([
    // The mocked text is 20x10
    ['always', 40, 40, {width: 40, height: 40}],
    [true, 10, 10, {width: 10, height: 10}],
    ['exceed', 40, 40, {width: 20, height: 10}],
    ['exceed', 10, 40, {width: 10, height: 5}],
    ['exceed', 40, 4, {width: 8, height: 4}]
])('scales the font of a label with %s in %ix%i', (scaleFont, width, height, expected) => {
    const field = createTextField({value: 'Alice', x: 0, y: 0, width, height, autoSize: false, scaleFont, rotation: 0, border: {width: 0}});
    expect(field.children.at(-1)).toMatchObject({text: 'Alice', ...expected});
});

test.each([
    ['rectangle', createRectangleShapeField, 'rect', [0, 0, 40, 20]],
    ['circle', createCircleShapeField, 'ellipse', [20, 10, 20, 10]],
    ['triangle', createTriangleShapeField, 'moveTo', [0, 20]]
])('draws a transparent %s with a border', (type, create, method, args) => {
    const field = create({x: 5, y: 6, width: 40, height: 20, color: -1, rotation: 1, border: {width: 2, color: '#112233'}});
    const shape = field.children[0];
    expect(field.options.type).toBe(type);
    expect(shape[method]).toHaveBeenCalledWith(...args);
    expect(shape.fill).toHaveBeenCalledWith({color: 0xffffff, alpha: 0});
    expect(shape.stroke).toHaveBeenCalledWith({width: 2, color: 0x112233});
    expect(field.position).toMatchObject({x: 5, y: 6});
});

test('draws a polygon with its points scaled to the field size', () => {
    const points = [{x: 0, y: 1}, {x: 0.25, y: 0}, {x: 1, y: 0.5}];
    const field = createPolygonShapeField({x: 5, y: 6, width: 40, height: 20, color: -1, rotation: 1, points, border: {width: 2, color: '#112233'}});
    const shape = field.children[0];
    expect(shape.poly).toHaveBeenCalledWith([0, 20, 10, 0, 40, 10], true);
    expect(shape.fill).toHaveBeenCalledWith({color: 0xffffff, alpha: 0});
    expect(shape.stroke).toHaveBeenCalledWith({width: 2, color: 0x112233});
    expect(field.rotation).toBe(1);
    expect(field.position).toMatchObject({x: 5, y: 6});
});

test.each([
    ['missing points', undefined],
    ['two points', [{x: 0, y: 0}, {x: 1, y: 1}]],
    ['a non-numeric coordinate', [{x: 0, y: 0}, {x: 1, y: 1}, {x: 'a', y: 1}]]
])('rejects a polygon with %s', (_, points) => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(createPolygonShapeField({x: 0, y: 0, width: 40, height: 20, points, border: {width: 1}})).toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
});

test.each([
    ['barcode', createBarcodeField, {fontFamily: 'code39'}, {bcid: 'code39'}],
    ['qrcode', createQRCodeField, {ecLevel: 'H'}, {bcid: 'qrcode', eclevel: 'H'}],
    ['pdf417', createPDF417Field, {ecLevel: 2}, {bcid: 'pdf417', eclevel: 2}],
    ['datamatrix', createDatamatrixField, {sizeIdx: '24', scheme: '0'}, {bcid: 'datamatrixrectangular', version: '8x18'}],
    ['datamatrix', createDatamatrixField, {sizeIdx: '0', scheme: '0'}, {bcid: 'datamatrix', format: 'square', version: '10x10'}],
    ['datamatrix', createDatamatrixField, {sizeIdx: '0', scheme: '6'}, {bcid: 'gs1datamatrix', format: 'square', version: '10x10'}],
    ['datamatrix', createDatamatrixField, {sizeIdx: '24', scheme: '6'}, {bcid: 'gs1datamatrix', format: 'rectangle', version: '8x18'}]
])('generates %s with expected encoder options', async (type, create, extra, expected) => {
    bwipjs.toBuffer.mockResolvedValue(Buffer.from('png'));
    imageParser.load.mockResolvedValue(new PIXI.Texture());
    const options = {value: '12345', width: 120, height: 60, x: 7, y: 9, color: '#000000', rotation: 0.5, ...extra};
    const field = await create(options, 300);
    expect(bwipjs.toBuffer).toHaveBeenCalledWith(expect.objectContaining({
        text: '12345', width: 10.16, height: 5.08, ...expected
    }));
    expect(field.options).toMatchObject({type, width: 120, height: 60});
    expect(field).toMatchObject({x: 7, y: 9, rotation: 0.5});
    expect(field.children[0]).toMatchObject({width: 120, height: 60});
    // The field must accept children, as the selection box is added to it.
    expect(field).not.toBeInstanceOf(PIXI.Sprite);
});

test('draws a QR code with content in its configured box', async () => {
    bwipjs.toBuffer.mockResolvedValue(Buffer.from('png'));
    bwipjs.raw.mockReturnValue([{pixx: 61}]);
    imageParser.load.mockResolvedValue(new PIXI.Texture());
    const options = {value: 'BEGIN:VCARD', content: {type: 'vcard'}, width: 160, height: 120, x: 7, y: 9, color: '#000000', rotation: 0.5};
    const field = await createQRCodeField(options, 300, 2);
    expect(bwipjs.toBuffer.mock.calls[0][0]).toMatchObject({text: 'BEGIN:VCARD', scale: 4});
    expect(field.options).toMatchObject({width: 160, height: 120});
    expect(field).toMatchObject({x: 7, y: 9, rotation: 0.5});
    expect(field.children[1]).toMatchObject({width: 120, height: 120, x: 20, y: 0});
});

test('keeps a QR code field whose content is empty', async () => {
    const field = await createQRCodeField({value: '', content: {type: 'phone'}, width: 50, height: 50, x: 0, y: 0, color: '#000000'});
    expect(field.options.content).toEqual({type: 'phone'});
    expect(field.children).toHaveLength(1);
    expect(bwipjs.toBuffer).not.toHaveBeenCalled();

    // Text too long
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    bwipjs.raw.mockImplementationOnce(() => { throw new Error('too long'); });
    const tooLong = await createQRCodeField({...field.options, value: 'tel:1'});
    expect(tooLong.children).toHaveLength(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
});

test.each([
    ['cover', {x: 50, y: 0, width: 100, height: 100}, {x: 0, y: 0, width: 80, height: 80}],
    ['contain', undefined, {x: 0, y: 20, width: 80, height: 40}]
])('fits a picture with %s', async (fit, frame, expected) => {
    imageParser.load.mockResolvedValue(new PIXI.Texture(200, 100));
    const field = await createPictureField({value: PNG, x: 4, y: 8, width: 80, height: 80, fit, border: {width: 0}}, {autoSizeImg: true, maxWidth: 10, maxHeight: 10});
    expect(field.options).toMatchObject({width: 80, height: 80});
    expect(field.children[0]).toMatchObject(expected);
    if (frame) {
        expect(field.children[0].texture.frame).toMatchObject(frame);
    }
    expect(field.children[0].mask).toBeUndefined();
});

test('resizes the box of a picture to its ratio with scale', async () => {
    imageParser.load.mockResolvedValue(new PIXI.Texture(200, 100));
    const wide = await createPictureField({value: PNG, x: 4, y: 8, width: 80, height: 80, fit: 'scale', border: {width: 0}});
    expect(wide.options).toMatchObject({x: 4, y: 8, width: 80, height: 40});
    expect(wide.children[0]).toMatchObject({x: 0, y: 0, width: 80, height: 40});

    const tall = await createPictureField({value: PNG, x: 0, y: 0, width: 300, height: 50, fit: 'scale', border: {width: 0}});
    expect(tall.options).toMatchObject({width: 100, height: 50});
    expect(tall.children[0]).toMatchObject({width: 100, height: 50});
});

test('rounds rectangles and draws lines', () => {
    const rectangle = createRectangleShapeField({x: 0, y: 0, width: 40, height: 20, cornerRadius: 50, color: '#000000', border: {width: 1, color: '#000000'}});
    expect(rectangle.children[0].roundRect).toHaveBeenCalledWith(0, 0, 40, 20, 10);

    const points = [{x: 0, y: 1}, {x: 1, y: 0}];
    const line = createLineShapeField({x: 5, y: 6, width: 40, height: 20, points, color: '#ff0000', lineWidth: 3}).children[0];
    expect(line.moveTo).toHaveBeenCalledWith(0, 20);
    expect(line.lineTo).toHaveBeenCalledWith(40, 0);
    expect(line.stroke.mock.calls).toEqual([[{width: 3, color: 0xff0000}]]);
    expect(createLineShapeField({width: 1, height: 1, points, color: 0}, true).children[0].stroke.mock.calls[0][0]).toMatchObject({width: 10, alpha: 0});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(createLineShapeField({width: 1, height: 1, points: [points[0]]})).toBeNull();
    error.mockRestore();
});

test('keeps the size of a barcode with its text, and uses the barcode name as is', async () => {
    bwipjs.toBuffer.mockResolvedValue(Buffer.from('png'));
    bwipjs.raw.mockReturnValue([{sbs: [1, 2, 1]}]);
    imageParser.load.mockResolvedValue(new PIXI.Texture());
    const options = {value: '12', fontFamily: 'gs1-128', showText: true, textSize: 10, width: 120, height: 60, x: 7, y: 9, color: '#000000'};
    const field = await createBarcodeField(options, 300);
    expect(bwipjs.toBuffer).toHaveBeenCalledWith(expect.objectContaining({bcid: 'gs1-128', includetext: true}));
    expect(field.options).toMatchObject({width: 120, height: 60, fontFamily: 'gs1-128'});
    expect(field.children[0]).toMatchObject({width: 120, height: 60});
    await createBarcodeField({...options, fontFamily: 'rationalizedCodabar', showText: false}, 300);
    expect(bwipjs.toBuffer).toHaveBeenLastCalledWith(expect.objectContaining({bcid: 'rationalizedCodabar', includetext: false}));
});
