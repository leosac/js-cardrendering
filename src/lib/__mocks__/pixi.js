const {jest: mockJest} = require('@jest/globals');

class Container {
    constructor() {
        this.children = [];
        this.position = {x: 0, y: 0, set: (x, y) => { this.position.x = x; this.position.y = y; }};
        this.scale = {x: 1, y: 1};
        this.events = {};
        this.destroy = mockJest.fn();
    }
    get x() { return this.position.x; }
    set x(value) { this.position.x = value; }
    get y() { return this.position.y; }
    set y(value) { this.position.y = value; }
    addChild(child) { this.children.push(child); child.parent = this; return child; }
    removeChild(child) { this.children = this.children.filter(item => item !== child); }
    removeChildren() { this.children = []; }
    getChildAt(index) { return this.children[index]; }
    on(name, callback) { this.events[name] = callback; return this; }
}

class Graphics extends Container {
    constructor() {
        super();
        for (const name of ['rect', 'roundRect', 'ellipse', 'poly', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke']) {
            this[name] = mockJest.fn(() => this);
        }
    }
}

class Texture {
    constructor(width = 100, height = 50) {
        if (typeof width === 'object') {
            Object.assign(this, {width: width.frame.width, height: width.frame.height}, width);
            return;
        }
        this.width = width;
        this.height = height;
        this.source = {hasLoaded: true, once: mockJest.fn()};
        this.once = mockJest.fn();
    }
    static from(resource) {
        // Like PixiJS 8, strings are only looked up in the cache (always empty here), never loaded.
        return typeof resource === 'string' ? undefined : new Texture();
    }
}
Texture.WHITE = new Texture(1, 1);

class Sprite extends Container {
    constructor(texture) {
        super();
        this.texture = texture;
        this.width = texture.width;
        this.height = texture.height;
        this.anchor = {set: mockJest.fn()};
    }
    addChild() { throw new Error('Only Containers are allowed to have children in PixiJS 8'); }
    static from(texture) { return new Sprite(texture); }
}

class Text extends Container {
    constructor({text, style}) {
        super();
        this.text = text;
        this.style = style || {};
        this.width = 20;
        this.height = 10;
        this.anchor = {set: mockJest.fn()};
    }
}

class Rectangle {
    constructor(x, y, width, height) { Object.assign(this, {x, y, width, height}); }
}

class Point {
    constructor(x, y) { this.x = x; this.y = y; }
}

module.exports = {
    Container, Graphics, Texture, Sprite, Text, Point, Rectangle,
    ObservablePoint: class extends Point {
        constructor(...args) { super(args[2], args[3]); }
    },
    Assets: {
        load: mockJest.fn(),
        unload: mockJest.fn(),
        // Single image load parser, used for (uncached) data URL textures.
        loader: {parsers: [{name: 'mockImage', test: mockJest.fn(() => true), load: mockJest.fn()}]}
    },
    autoDetectRenderer: mockJest.fn()
};
