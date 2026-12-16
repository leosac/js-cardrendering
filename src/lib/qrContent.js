/**
 * @copyright Copyright (c) 2026, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/

/**
 * Generation of the text of a QR code from a structured content (contact, email, event...).
 * Properties accept %%Name variables, replaced by the card data.
 */
const VARIABLE = /%%(\w+)/g;

const noEscape = text => text;
const singleLine = text => text.replace(/[\r\n]+/g, ' ');
// vCard and iCalendar text values
const escapeText = text => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');
const escapeUri = text => encodeURIComponent(text.replace(/\r\n|\r|\n/g, '\r\n'));
const escapeAddress = text => encodeURIComponent(text.replace(/\s/g, '')).replace(/%40/g, '@').replace(/%2C/g, ',');
// "(0)" is the national prefix, not dialed along with the country code
const cleanNumber = text => text.replace(/^(\s*(?:\+|00).*?)\(0\)/, '$1').replace(/[\s.()/-]/g, '');

function toText(value) {
    if (value === undefined || value === null) {
        return '';
    }
    return value instanceof Date && !isNaN(value) ? value.toISOString() : String(value);
}

function createReader(content, data) {
    const values = data && new Map(Object.entries(data).map(([key, value]) => [key.toLowerCase(), value]));

    return (property, escape = noEscape) => {
        const text = toText(content[property]).trim();
        if (values) {
            return escape(text.replace(VARIABLE, (match, name) => toText(values.get(name.toLowerCase()))).trim());
        }
        // No data: keep the variables readable
        return text.split(/(%%\w+)/).map((part, i) => i % 2 ? part : escape(part)).join('');
    };
}

function hasVariable(text) {
    return /%%\w/.test(text);
}

function line(name, value) {
    return value ? [name + ':' + value] : [];
}

function buildVCard(read) {
    const firstName = read('firstName', escapeText);
    const lastName = read('lastName', escapeText);
    const organization = read('organization', escapeText);
    const fullName = [firstName, lastName].filter(Boolean).join(' ') || organization;
    if (!fullName) {
        return '';
    }

    const address = ['street', 'city', 'region', 'postalCode', 'country'].map(p => read(p, escapeText));
    return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:' + lastName + ';' + firstName + ';;;',
        'FN:' + fullName,
        ...line('ORG', organization),
        ...line('TITLE', read('jobTitle', escapeText)),
        ...line('TEL;TYPE=WORK,VOICE', read('phone', cleanNumber)),
        ...line('TEL;TYPE=CELL', read('mobile', cleanNumber)),
        ...line('EMAIL', read('email', escapeText)),
        ...line('URL', read('website', singleLine)),
        ...line('ADR;TYPE=WORK', address.some(Boolean) ? ';;' + address.join(';') : ''),
        'END:VCARD'
    ].join('\r\n');
}

function buildEmail(read) {
    const address = read('address', escapeAddress);
    if (!address) {
        return '';
    }
    const params = ['subject', 'body']
        .map(property => [property, read(property, escapeUri)])
        .filter(([, value]) => value)
        .map(([property, value]) => property + '=' + value);
    return 'mailto:' + address + (params.length > 0 ? '?' + params.join('&') : '');
}

function buildPhone(read) {
    const number = read('number', text => cleanNumber(text).replace(/#/g, '%23'));
    return number ? 'tel:' + number : '';
}

function buildSms(read) {
    const number = read('number', cleanNumber);
    return number ? 'SMSTO:' + number + ':' + read('message') : '';
}

function buildGeo(read) {
    const coordinates = [['latitude', 90], ['longitude', 180]].map(([property, max]) => {
        const text = read(property).replace(',', '.');
        if (hasVariable(text)) {
            return text;
        }
        return text !== '' && Math.abs(Number(text)) <= max ? text : '';
    });
    return coordinates.every(Boolean) ? 'geo:' + coordinates.join(',') : '';
}

/**
 * Parse "2026-12-31", "2026-12-31 09:00" or an ISO 8601 date.
 * Without time zone, the time is the local time of whoever scans the code.
 */
function parseDate(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(text);
    if (!match) {
        return null;
    }
    const [, year, month, day, hours, minutes, seconds, zone] = match;
    const parts = [year, month, day, hours ?? 0, minutes ?? 0, seconds ?? 0].map(Number);
    const time = Date.UTC(parts[0], parts[1] - 1, ...parts.slice(2));
    const date = new Date(time);
    if (date.getUTCMonth() !== parts[1] - 1 || date.getUTCDate() !== parts[2] || parts[3] > 23 || parts[4] > 59 || parts[5] > 59) {
        return null;
    }
    let offset = 0;
    if (zone && zone.toUpperCase() !== 'Z') {
        const digits = zone.replace(/\D/g, '');
        offset = (zone[0] === '-' ? -1 : 1) * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2)));
    }
    return {day: Date.UTC(parts[0], parts[1] - 1, parts[2]), time: time - offset * 60000, hasTime: hours !== undefined, utc: !!zone};
}

const formatTime = time => new Date(time).toISOString().replace(/\.\d+Z$/, '').replace(/[-:]/g, '');
const formatDay = time => formatTime(time).slice(0, 8);

function buildEventDates(read, allDay) {
    const startText = read('start');
    const endText = read('end');
    if (hasVariable(startText)) {
        return [...line('DTSTART', startText), ...line('DTEND', endText)];
    }

    const start = parseDate(startText);
    if (!start) {
        return [];
    }
    const wholeDay = allDay || !start.hasTime;
    const dates = [wholeDay ? 'DTSTART;VALUE=DATE:' + formatDay(start.day) : 'DTSTART:' + formatTime(start.time) + (start.utc ? 'Z' : '')];
    if (endText) {
        const end = hasVariable(endText) ? null : parseDate(endText);
        if (hasVariable(endText)) {
            dates.push('DTEND:' + endText);
        } else if (end && wholeDay && end.day >= start.day) {
            // The end day is excluded in iCalendar
            dates.push('DTEND;VALUE=DATE:' + formatDay(end.day + 24 * 3600 * 1000));
        } else if (end && !wholeDay && end.hasTime && end.utc === start.utc && end.time >= start.time) {
            dates.push('DTEND:' + formatTime(end.time) + (end.utc ? 'Z' : ''));
        } else {
            console.warn('jscardrendering : the event end date is ignored, it is invalid or before the start date.');
        }
    }
    return dates;
}

function buildEvent(read, content) {
    const title = read('title', escapeText);
    const dates = buildEventDates(read, content.allDay === true);
    if (!title || dates.length === 0) {
        return '';
    }
    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        'SUMMARY:' + title,
        ...dates,
        ...line('LOCATION', read('location', escapeText)),
        ...line('DESCRIPTION', read('description', escapeText)),
        'END:VEVENT',
        'END:VCALENDAR'
    ].join('\r\n');
}

const builders = {
    vcard: buildVCard,
    email: buildEmail,
    phone: buildPhone,
    sms: buildSms,
    geo: buildGeo,
    event: buildEvent
};

/**
 * Build the text of a QR code from its structured content.
 * @param content The content, see the `qrContent` definitions of the JSON schema
 * @param data The card data. Variables are kept as is if undefined.
 * @returns The text, empty if a required property is missing or invalid
 */
function buildQRContent(content, data) {
    if (!content || !Object.hasOwn(builders, content.type)) {
        console.error('jscardrendering : unsupported QR code content type.', content?.type);
        return '';
    }
    return builders[content.type](createReader(content, data), content);
}

/**
 * Get the names of the variables used by a structured content.
 */
function getContentVariables(content) {
    const names = new Map();
    Object.values(content ?? {}).filter(value => typeof value === 'string').forEach(value => {
        for (const [, name] of value.matchAll(VARIABLE)) {
            if (!names.has(name.toLowerCase())) {
                names.set(name.toLowerCase(), name);
            }
        }
    });
    return [...names.values()];
}

export { buildQRContent, getContentVariables };
