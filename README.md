# JS-CardRendering [![Build Status](https://github.com/leosac/js-cardrendering/actions/workflows/node.js.yml/badge.svg?branch=master)](https://github.com/leosac/js-cardrendering/actions/workflows/node.js.yml)
JS-CardRendering is a javascript library used to render card printing templates.
For node.js and web browsers.

![CardRendering Sample](https://github.com/leosac/js-cardrendering/blob/master/example/sample-cardrendering-red.png?raw=true)

Related projects using *js-cardrendering*:
 * [js-cardeditor](https://github.com/leosac/js-cardeditor): a web editor for card printing template
 * [card-printing-worker](https://github.com/leosac/card-printing-worker): a node server providing REST API for bitmap generation/printing
 * [leosac-credential-provisioning](https://leosac.com/credential-provisioning/): a complete professional card provisioning solution for both card encoding and printing

## Usage
```js
const template = {
  layout: {
    size: 'cr80',
    orientation: 'landscape'
  },
  sides: {
    front: {
      background: {
        color: '#ff0000'
      },
      fields: [
        {
          type: 'label',
          autoSize: true,
          color: '#000000',
          value: 'My first card',
          width: 46,
          height: 18,
          x: 80,
          y: 50
        },
        {
          type: 'qrcode',
          value: 'https://www.leosac.com',
          width: 132,
          height: 132,
          x: 250,
          y: 100
        }
      ]
    }
  }
};
```

The [JSON Schema](./json-schema.json) validates the persisted `template`.
`CardRenderer#toJson()` returns one card side, such as
`template.sides.front`.

### Field options
Besides their own properties, all fields accept `opacity` (0 to 1) and `locked` (cannot be moved, resized nor deleted in an editor).

The `border` of a field has a `width`, a `color` and a `position`: `center` (default, the border is centered on the edge of the field,
so half of it covers the content), `inside` or `outside` (the border is drawn around the field box and never covers its content).

Labels, pictures, codes and fingerprints accept `padding`: the space in pixels between the field box and its content, as a number for
every side or as `{top, right, bottom, left}`. The background and the border still fill the field box, and `x`, `y`, `width` and
`height` are still those of the box. A label text is aligned, scaled and truncated within the padding. The padding of a code is its
quiet zone, filled with its `colorFill`.

| Field | Options |
|---|---|
| `picture` | `fit`: `stretch` (default), `cover` (cropped to fill the box), `contain` (entirely visible) or `scale` (the field box is resized to the picture ratio, within its `width` and `height`). `shape`: `rectangle` (default), `rounded` (see `cornerRadius`) or `ellipse` |
| `barcode` | `showText` displays the text below the bars, `textSize` is its size in pixels |
| `rectangle` | `cornerRadius` |
| `label` | `fontStyle`: `Normal`, `Bold`, `Italic` or `BoldItalic`. `underline`. `scaleFont`: `false` (default), `always` (or `true`, the text is stretched to fill the field) or `exceed` (the font size is kept, unless the text exceeds the field: then it is shrunk to fit, keeping its ratio) |
| `line` | `points` (both ends, as fractions of the field `width` and `height`), `color` and `lineWidth` |

### Macros
With `useMacros`, the following are replaced in the `value` of a field by `setCardData`:

| Macro | Result |
|---|---|
| `%%Name` | The card data `Name` |
| `$UPP(text)`, `$LOW(text)` | The text in upper case, in lower case |
| `$SUB(index,length,text)` | A part of the text |
| `$EXPLODE(index,separator,text)` | An item of a list. The separator is optional (default to a comma) |
| `$CONTAINS(search,text,success,error)` | `success` or `error`, depending on whether the text contains `search` |
| `$TIMESTAMP(date)` | The Unix timestamp of a date, UTC unless it has a time zone |
| `$DATE(format,date)` | A date written with `format` (see below). Without date, or left blank, it is today |
| `$ADDDATE(amount,unit,date)` | The date plus an amount of `days`, `weeks`, `months` or `years`, which can be negative, as `YYYY-MM-DD`. Without date, or left blank, it is today. 31/01 + 1 month is the last day of February |
| `$AGE(date)` | The age, in whole years, of someone born on that date. Born on 29/02, one is a year older on 01/03 when the year is not a leap year |
| `$DEFAULT(fallback,text)` | The text, or `fallback` when it is empty or only spaces |
| `$IF(value,expected,then,else)` | `then` when the value is exactly `expected`, otherwise `else` (optional). Case sensitive |
| `$PAD(length,char,text)` | The text padded on the left with `char` (default to `0`) up to `length` characters, on the right with a negative length |
| `$PROPER(text)` | Each word with an initial capital letter, also after a hyphen or an apostrophe: `jean-pierre DUPONT` gives `Jean-Pierre Dupont` |
| `$INITIALS(text)` | The initials, in upper case. A hyphen separates words: `Jean-Pierre Dupont` gives `JPD` |
| `$TRIM(text)` | The text without its leading and trailing spaces, and with single spaces inside |
| `$REPLACE(search,replace,text)` | The text with every `search` replaced, as is (not a regular expression) |
| `$HEX2DEC(hex)` | A hexadecimal number in decimal. `0x`, spaces, `:` and `-` are ignored, so `04:A2:3B` works. Long numbers stay exact |
| `$DEC2HEX(number)` | A decimal number in upper case hexadecimal. Combine with `$PAD` for leading zeros |

A text can contain several of them, such as `%%FirstName $UPP(%%LastName)`, and they can be nested: the inner ones are resolved
first, such as `$DATE(DD/MM/YYYY,$ADDDATE(2,years,%%IssueDate))`. The card data is inserted as is: the macros and variables it may
contain are never resolved. The last argument of `$UPP`, `$SUB`, `$DEFAULT` and the other text macros can contain commas.

Dates look like `2026-12-31`, `2026/12/31`, `2026-12-31 09:00` or `2026-12-31T09:00:00Z`, or are Unix timestamps in seconds.
Without a time zone, a date is the same calendar day wherever the card is printed. A date that is invalid or empty in the card data
gives an empty result, never today's date: check the required dates before printing.

The `$DATE` format accepts `YYYY`, `YY`, `MM`, `M` (month without leading zero), `DD`, `D`, `HH`, `H`, `mm` (minutes) and `ss`.
Other letters can be put in square brackets: `$DATE([Issued on] DD/MM/YYYY)`. The format can contain commas.

### Checking the cards before printing
`setCardData` returns the fields that would not be printed as expected, so that a batch can stop or skip a bad card before printing it:

```js
const report = await renderer.setCardData(card);
if (report.overflow.length || report.missing.length || report.errors.length) {
  console.warn('Card not printed', card.id, report);
}
```

Each entry has the `name`, `type` and `index` of the field (its position in `getTemplate().fields`):

- `overflow`: labels whose text is cut because it does not fit, with the full `value` and the `printed` text. A label with `scaleFont`
  or `autoSize` never overflows.
- `missing`: fields with `required: true` whose value is empty or only spaces, once the macros are resolved, and required pictures
  without picture in the card data (the template picture would be printed).
- `errors`: codes that cannot be encoded and pictures that cannot be loaded, with the `error`.

Fields hidden by a conditional rendering are not checked.

### Conditional rendering
`conditionalRenderingEntries` changes a property of a field depending on a value:

```js
{
  type: 'label',
  value: 'Escort required',
  conditionalRenderingEntries: [
    { source: 'Level', condition: 'Visitor', targetProperty: 'isVisible', propertyValue: 'true' }
  ]
}
```

- `source`: name of the card data to test. If missing, the value of the field itself is tested.
- `condition`: the expected value, or a regular expression with `isRegex: true`.
- `targetProperty`: `isVisible`, `xPosition`, `yPosition` or any property of the field, like `color` or `border.color`.
- `propertyValue`: the value to set.

A field made visible on a condition is hidden otherwise. The template itself is never altered. With `interaction`, fields are not moved and
hidden fields are faded, so that they can be edited. Set `renderer.data.designmode` to `false` to draw them as printed.

### QR code content
By default, a QR code holds the raw text or URI of its `value`. Set `content` to generate it from structured data instead:

```js
{
  type: 'qrcode',
  name: 'Contact',
  ecLevel: 'M',
  width: 180,
  height: 180,
  x: 230,
  y: 60,
  content: {
    type: 'vcard',
    firstName: '%%FirstName',
    lastName: '%%LastName',
    organization: 'Leosac',
    email: '%%Email'
  }
}
```

| `content.type` | Properties (required ones in bold) |
|---|---|
| `vcard` | `firstName`, `lastName`, `organization` (**one of these three**), `jobTitle`, `phone`, `mobile`, `email`, `website`, `street`, `city`, `postalCode`, `region`, `country` |
| `email` | **`address`**, `subject`, `body` |
| `phone` | **`number`** |
| `sms` | **`number`**, `message` |
| `geo` | **`latitude`**, **`longitude`** |
| `event` | **`title`**, **`start`**, `end`, `allDay`, `location`, `description` |

Event dates look like `2026-12-31` or `2026-12-31 09:00`. Without a time zone, it is the local time of whoever scans the code.

`setCardData` replaces the `%%Name` variables and escapes the values. Nothing is drawn if a required property ends up empty or invalid.
A value provided for the QR code field itself (here `Contact`) has priority over the generated one.

`value` is optional with `content`: it is generated when missing. If you change `content` without calling `setCardData`, remove `value`
or update it with `buildQRContent(content)`. `getContentVariables(content)` returns the names of the variables used.

The longer the text, the denser the QR code: print contacts and events larger than a simple link.

### Node
`npm install @leosac/cardrendering --save`

PIXI.js is required. It is a peer dependency because of the differents versions available depending of your targeted environment.
Use `npm install pixi.js --save` or `npm install @pixi/node --save`.

```js
import { createCanvas } from "canvas";
import { CardRenderer } from "@leosac/cardrendering";

const renderer = new CardRenderer({
  canvas: createCanvas(445, 280),
  grid: {
    ruler: true
  }
});
renderer.createCardStage(template.layout, template.sides.front);
renderer.animate();
```

### Web Browser
```html
<script type="text/javascript" src="cardrendering.js" />
<canvas id="card"></canvas>
```

```js
const renderer = new cardrendering.CardRenderer({
  canvas: document.getElementById('card'),
  grid: {
    ruler: true
  }
});
renderer.createCardStage(template.layout, template.sides.front);
renderer.animate();
```

## From source
```bash
git clone https://github.com/leosac/js-cardrendering.git
cd "js-cardrendering"
npm install
```

### Build for redistribution
```bash
npm run build
```

### Build the example page
```bash
npm run build:example
```
This writes fixed files to `example/dist/index.html` and `example/dist/cardrendering.js`.

### Run tests
```bash
npm run test
```

## Parameters

### CardRenderer constructor

#### canvas
The canvas where to render the template.
#### grid
Grid/View settings
```js
{
  ruler: false
}
```
#### interaction
Set to `true` to enable onCard* events.
#### onCardClickDown
Event triggered on card click down.
#### onCardClickUp
Event triggered on card click up.
#### onCardMouseMove
Event triggered on card mouse move.
#### onFieldDragStart
Event triggered on a field drag start.
#### onFieldDragEnd
Event triggered on a field drag end.
#### onFieldDragMove
Event triggered on a field drag move.
#### onSelectedSpriteCreated
Event triggered on selected sprite creation. The selected field is passed as last argument: `(cardside, sprite, width, height, scale, field)`.
#### onFieldAdded
Event triggered on new field addition.
#### onSelectionChanged
Event triggered on field selection change.
#### onChange
Event triggered on template content change.
#### onError
Event triggered on error.

### createCardStage method

#### layout.size
The card layout size.
  - `cr80` : Standard CR-80 card size
  - `cr79` : CR-79 card size
  - `cr100` : CR-100 ID card size
  - `res_4to3` : 4/3 visual
  - `res_3to2` : 3/2 visual
  - `res_8to5` : 8/5 visual
  - `res_5to3` : 5/3 visual
  - `res_16to9` : 16/9 visual
  - `custom` : Use custom size
#### layout.orientation
The layout orientation.
 - `landscape`
 - `portrait`
#### tpl
The template to render.
#### resize
Resize based on the parent container. If the layout size exceed the container size, then rulers are forced as disabled and the view scaled.

# License
This project has been created by Leosac SAS.
The source code of this library is released under LGPLv3 license.