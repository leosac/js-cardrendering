import {describe, expect, jest, test} from '@jest/globals';
import { buildQRContent, getContentVariables } from './qrContent';

const lines = (...items) => items.join('\r\n');

describe('buildQRContent', () => {
    test('builds an escaped contact from card data', () => {
        expect(buildQRContent({
            type: 'vcard', firstName: '%%FirstName', lastName: '%%LASTNAME', organization: 'A; B, C\\D',
            jobTitle: '%%Title %%Level', phone: '+33 (0)1.23-45 67', mobile: '%%Mobile', email: 'e@example.com',
            website: 'https://example.com/a,b', street: '1 rue X\n2e étage', city: 'Paris', postalCode: '75001', country: 'France'
        }, {firstname: 'Éloïse', LastName: 'O;Neil', title: 'Engineer', level: 0})).toBe(lines(
            'BEGIN:VCARD', 'VERSION:3.0', 'N:O\\;Neil;Éloïse;;;', 'FN:Éloïse O\\;Neil', 'ORG:A\\; B\\, C\\\\D', 'TITLE:Engineer 0',
            'TEL;TYPE=WORK,VOICE:+331234567', 'EMAIL:e@example.com', 'URL:https://example.com/a,b',
            'ADR;TYPE=WORK:;;1 rue X\\n2e étage;Paris;;75001;France', 'END:VCARD'
        ));
    });

    test('card data cannot inject other properties', () => {
        const text = buildQRContent({type: 'vcard', firstName: '%%n', phone: '%%n', email: '%%n', website: '%%n'}, {n: 'A\r\nNOTE:x'});
        expect(text.split('\r\n').some(line => line.startsWith('NOTE'))).toBe(false);
        // Nor is it resolved again
        expect(buildQRContent({type: 'phone', number: '%%a'}, {a: '%%b', b: '1'})).toBe('tel:%%b');
    });

    test.each([
        ['email', {address: 'a@b.com', subject: 'Hi & bye', body: 'é\n2'}, 'mailto:a@b.com?subject=Hi%20%26%20bye&body=%C3%A9%0D%0A2'],
        ['email', {address: 'a@b.com'}, 'mailto:a@b.com'],
        ['phone', {number: '+33 6 12 34'}, 'tel:+3361234'],
        ['phone', {number: '*21#'}, 'tel:*21%23'],
        ['sms', {number: '06 12', message: 'Hello: you'}, 'SMSTO:0612:Hello: you'],
        ['geo', {latitude: '48,85', longitude: '-2.35'}, 'geo:48.85,-2.35'],
        ['vcard', {organization: 'Leosac'}, lines('BEGIN:VCARD', 'VERSION:3.0', 'N:;;;;', 'FN:Leosac', 'ORG:Leosac', 'END:VCARD')]
    ])('builds %s %j', (type, content, expected) => {
        expect(buildQRContent({type, ...content}, {})).toBe(expected);
    });

    test.each([
        ['2026-12-31 09:00', '2026-12-31 10:30', false, ['DTSTART:20261231T090000', 'DTEND:20261231T103000']],
        ['2026-12-31T09:00:00.000Z', '2026-12-31T12:00:00+02:00', false, ['DTSTART:20261231T090000Z', 'DTEND:20261231T100000Z']],
        ['2026-12-31', '', false, ['DTSTART;VALUE=DATE:20261231']],
        ['2026-12-30 09:00', '2026-12-31', true, ['DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270101']]
    ])('builds an event from %s to %s', (start, end, allDay, dates) => {
        expect(buildQRContent({type: 'event', title: 'Fair, 2026', start, end, allDay, location: 'Hall 1'}, {})).toBe(lines(
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'SUMMARY:Fair\\, 2026', ...dates, 'LOCATION:Hall 1', 'END:VEVENT', 'END:VCALENDAR'
        ));
    });

    test('ignores an event end before its start', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        expect(buildQRContent({type: 'event', title: 'A', start: '2026-12-31 09:00', end: '2026-12-31 08:00'}, {})).not.toContain('DTEND');
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });

    test.each([
        {type: 'vcard', firstName: '%%Missing', email: 'a@b.com'},
        {type: 'email', subject: 'A'}, {type: 'phone'}, {type: 'sms', message: 'A'},
        {type: 'geo', latitude: '95', longitude: '2'}, {type: 'geo', latitude: '1', longitude: ''}, {type: 'geo', latitude: 'x', longitude: '2'},
        {type: 'event', title: 'A', start: '2026-02-30'}, {type: 'event', start: '2026-02-20'}
    ])('is empty without the required values: %j', content => {
        expect(buildQRContent(content, {})).toBe('');
    });

    test('keeps the variables readable without data', () => {
        expect(buildQRContent({type: 'email', address: '%%Email', subject: 'Hi %%Name!'})).toBe('mailto:%%Email?subject=Hi%20%%Name!');
        expect(buildQRContent({type: 'geo', latitude: '%%Lat', longitude: '2'})).toBe('geo:%%Lat,2');
        expect(buildQRContent({type: 'event', title: 'A', start: '%%Start', end: '%%End'})).toContain('DTSTART:%%Start\r\nDTEND:%%End');
    });

    test('reports unsupported types', () => {
        const error = jest.spyOn(console, 'error').mockImplementation(() => {});
        expect(buildQRContent({type: 'toString'})).toBe('');
        expect(buildQRContent(undefined)).toBe('');
        expect(error).toHaveBeenCalledTimes(2);
        error.mockRestore();
    });
});

test('lists the variables once', () => {
    expect(getContentVariables({type: 'event', title: '%%Name %%Title', location: '%%NAME', allDay: true})).toEqual(['Name', 'Title']);
    expect(getContentVariables(undefined)).toEqual([]);
});
