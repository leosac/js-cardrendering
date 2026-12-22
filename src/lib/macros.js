/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/

/*
 * Macros and variables of the field values: `%%Name` is replaced by the card data, `$NAME(arg,...)` by the result of a macro.
 * Macros can be nested: the inner ones are resolved first. The card data is inserted as is: the macros and variables it may
 * contain are never resolved.
 */

const toText = value => (value === undefined || value === null) ? '' : String(value);

const MACRO_START = /\$(\w+)\(/y;
const VARIABLE = /%%(\w*)/y;

/**
 * Parse a text, up to the closing parenthesis of a macro when inArgs.
 * @returns {{args: Array, end: number, closed: boolean}} the parts of each argument (a single one for a text)
 */
function parse(text, start, inArgs) {
    const args = [[]];
    const push = part => args[args.length - 1].push(part);
    // Parentheses that are not macros, inside an argument
    let depth = 0;
    let i = start;
    while (i < text.length) {
        MACRO_START.lastIndex = i;
        let match = MACRO_START.exec(text);
        if (match) {
            // Saved first: the regular expression is used again by the inner parsing
            const argsStart = MACRO_START.lastIndex;
            const inner = parse(text, argsStart, true);
            if (inner.closed) {
                push({macro: match[1], args: inner.args, raw: text.slice(i, inner.end)});
                i = inner.end;
            } else {
                // Not closed: plain text
                push(match[0]);
                i = argsStart;
            }
            continue;
        }
        VARIABLE.lastIndex = i;
        match = VARIABLE.exec(text);
        if (match) {
            push({variable: match[1]});
            i = VARIABLE.lastIndex;
            continue;
        }
        const char = text[i++];
        if (inArgs) {
            if (char === '(') {
                ++depth;
            } else if (char === ')') {
                if (depth === 0) {
                    return {args, end: i, closed: true};
                }
                --depth;
            } else if (char === ',' && depth === 0) {
                args.push([]);
                continue;
            }
        }
        push(char);
    }
    return {args, end: i, closed: !inArgs};
}

function evaluatePart(part, data) {
    if (typeof part === 'string') {
        return part;
    }
    if (part.variable !== undefined) {
        return toText(data?.[part.variable.toLowerCase()]);
    }
    const params = part.args.map(arg => toText(evaluate(arg, data)));
    // Left blank in the template, rather than empty card data or the empty result of a macro which failed
    const blank = part.args.map(arg => arg.every(item => typeof item === 'string' && item.trim() === ''));
    const result = resolveMacro(part.macro.toUpperCase(), params, index => blank[index] ?? true);
    if (result === undefined) {
        console.warn("Cannot resolve macro.", part.raw);
        return part.raw;
    }
    return result;
}

/**
 * Value of parsed parts. A macro alone keeps the type of its result.
 */
function evaluate(parts, data) {
    if (parts.length === 1 && parts[0].macro !== undefined) {
        return evaluatePart(parts[0], data);
    }
    return parts.map(part => toText(evaluatePart(part, data))).join('');
}

/**
 * Replace the variables of a text, but not its macros.
 */
function resolveVariables(input, data) {
    return String(input).replace(/%%(\w*)/g, (match, name) => toText(data?.[name.toLowerCase()]));
}

/**
 * Replace the macros and variables of a text.
 */
function resolveMacros(input, data) {
    return evaluate(parse(toText(input), 0, false).args[0], data);
}

const pad2 = value => String(value).padStart(2, '0');
const isLeapYear = year => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const daysInMonth = (year, month) => [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];

/**
 * Read a date. Dates without time zone are local, so that a calendar date stays the same day.
 * @param text the date, or undefined for now
 * @returns {{date: Date, hasTime: boolean}|undefined} undefined if it is not a date
 */
function parseDate(text) {
    if (text === undefined) {
        return {date: new Date(), hasTime: false};
    }
    const value = toText(text).trim();
    if (value === '') {
        return undefined;
    }
    if (/^-?\d+$/.test(value)) {
        // Unix timestamp, in seconds as $TIMESTAMP
        return {date: new Date(Number(value) * 1000), hasTime: true};
    }
    const local = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/.exec(value);
    if (local) {
        const [year, month, day, hours, minutes, seconds] = local.slice(1).map(v => Number(v ?? 0));
        if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month - 1) || hours > 23 || minutes > 59 || seconds > 59) {
            return undefined;
        }
        const date = new Date(year, month - 1, day, hours, minutes, seconds);
        // Years below 100 are not shifted to 19xx
        date.setFullYear(year);
        return {date, hasTime: local[4] !== undefined};
    }
    // With a time zone
    const time = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) ? Date.parse(value) : NaN;
    return isNaN(time) ? undefined : {date: new Date(time), hasTime: true};
}

const DATE_TOKENS = /\[([^\]]*)\]|YYYY|YY|MM|M|DD|D|HH|H|mm|ss/g;

function formatDate(date, format) {
    const values = {
        YYYY: String(date.getFullYear()).padStart(4, '0'),
        YY: pad2(date.getFullYear() % 100),
        MM: pad2(date.getMonth() + 1),
        M: String(date.getMonth() + 1),
        DD: pad2(date.getDate()),
        D: String(date.getDate()),
        HH: pad2(date.getHours()),
        H: String(date.getHours()),
        mm: pad2(date.getMinutes()),
        ss: pad2(date.getSeconds())
    };
    return format.replace(DATE_TOKENS, (match, literal) => literal ?? values[match]);
}

/**
 * Add an amount of days, weeks, months or years. The day is kept within the month: 31/01 + 1 month is the last day of February.
 */
function addToDate(date, amount, unit) {
    const result = new Date(date.getTime());
    if (unit === 'days' || unit === 'weeks') {
        result.setDate(result.getDate() + amount * (unit === 'weeks' ? 7 : 1));
    } else {
        const months = result.getMonth() + amount * (unit === 'years' ? 12 : 1);
        const year = result.getFullYear() + Math.floor(months / 12);
        const month = ((months % 12) + 12) % 12;
        result.setDate(1);
        result.setFullYear(year, month, Math.min(date.getDate(), daysInMonth(year, month)));
    }
    return result;
}

const DATE_UNITS = {day: 'days', days: 'days', week: 'weeks', weeks: 'weeks', month: 'months', months: 'months', year: 'years', years: 'years'};

/**
 * Write a text with an initial upper case letter for each of its words, the others in lower case.
 */
function toProperCase(text) {
    return text.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (match, separator, letter) => separator + letter.toUpperCase());
}

/**
 * Read an integer, as a BigInt so that long card numbers stay exact.
 */
function parseBigInt(text, hex) {
    const value = text.trim().replace(hex ? /^0x|[\s:-]/gi : /\s/g, '');
    if (value === '' || !(hex ? /^[0-9a-f]+$/i : /^\d+$/).test(value)) {
        return undefined;
    }
    return BigInt(hex ? '0x' + value : value);
}

/**
 * Resolve a single macro.
 * @param macro its name, in upper case
 * @param params its arguments, resolved
 * @param isBlank whether an argument is left blank in the template, for the dates meaning now
 * @returns The result, undefined if the macro is not supported
 */
function resolveMacro(macro, params, isBlank = index => (params[index] ?? '').trim() === '') {
    // Rest of the arguments, for a text that can contain commas
    const rest = index => params.slice(index).join(',');
    // A date argument, now when it is left blank
    const dateFrom = index => params.slice(index).every((param, i) => isBlank(index + i)) ? undefined : rest(index);
    if (macro === "TIMESTAMP" && params.length >= 1) {
        // Without time zone, the date is UTC
        let date = params[0].trim().replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/, (match, y, m, d) => [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-'));
        if (/^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(date)) {
            date += 'Z';
        }
        const time = Math.floor(Date.parse(date) / 1000);
        return isNaN(time) ? '' : time;
    }
    if (macro === "UPP" && params.length >= 1) {
        return rest(0).toUpperCase();
    }
    if (macro === "LOW" && params.length >= 1) {
        return rest(0).toLowerCase();
    }
    if (macro === "EXPLODE" && params.length >= 2) {
        // The separator is optional, and can be a comma
        const separator = params.slice(1, -1).join(',') || ',';
        const parts = params[params.length - 1].split(separator);
        const index = Number(params[0]);
        if (parts[index] === undefined) {
            console.warn("EXPLODE macro error. Wrong index.");
            return '';
        }
        return parts[index];
    }
    if (macro === "CONTAINS" && params.length >= 2) {
        const success = params.length > 2 ? params[2] : params[1];
        const error = params.length > 3 ? params[3] : '';
        return params[1].includes(params[0]) ? success : error;
    }
    if (macro === "SUB" && params.length >= 3) {
        const index = Number(params[0]);
        return rest(2).substring(index, index + Number(params[1]));
    }
    if (macro === "DATE" && params.length >= 1) {
        // The format can contain commas: the date is the last argument, if any
        const format = params.length > 1 ? params.slice(0, -1).join(',') : params[0];
        const parsed = parseDate(params.length > 1 ? dateFrom(params.length - 1) : undefined);
        if (!parsed) {
            console.warn("DATE macro error. Invalid date.", params[params.length - 1]);
            return '';
        }
        return formatDate(parsed.date, format);
    }
    if (macro === "ADDDATE" && params.length >= 2) {
        const amount = Number(params[0].trim());
        const unit = DATE_UNITS[params[1].trim().toLowerCase()];
        const parsed = parseDate(dateFrom(2));
        if (!Number.isInteger(amount) || params[0].trim() === '' || !unit || !parsed) {
            console.warn("ADDDATE macro error. Invalid amount, unit or date.", params);
            return '';
        }
        return formatDate(addToDate(parsed.date, amount, unit), parsed.hasTime ? 'YYYY-MM-DD[T]HH:mm:ss' : 'YYYY-MM-DD');
    }
    if (macro === "AGE" && params.length >= 1) {
        const parsed = parseDate(rest(0));
        if (!parsed) {
            console.warn("AGE macro error. Invalid date.", rest(0));
            return '';
        }
        const birth = parsed.date;
        const today = new Date();
        // Born on 29/02: one year older on 01/03 when the year is not a leap year
        const before = today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
        return today.getFullYear() - birth.getFullYear() - (before ? 1 : 0);
    }
    if (macro === "DEFAULT" && params.length >= 2) {
        const text = rest(1);
        return text.trim() === '' ? params[0] : text;
    }
    if (macro === "IF" && params.length >= 3) {
        return params[0] === params[1] ? params[2] : (params[3] ?? '');
    }
    if (macro === "PAD" && params.length >= 3) {
        const length = Number(params[0].trim());
        const char = params[1] || '0';
        const text = rest(2);
        if (!Number.isInteger(length)) {
            console.warn("PAD macro error. Invalid length.", params[0]);
            return text;
        }
        // A negative length pads on the right
        return length < 0 ? text.padEnd(-length, char) : text.padStart(length, char);
    }
    if (macro === "PROPER" && params.length >= 1) {
        return toProperCase(rest(0));
    }
    if (macro === "INITIALS" && params.length >= 1) {
        return rest(0).split(/[\s-]+/).map(word => word.match(/\p{L}|\d/u)?.[0] ?? '').join('').toUpperCase();
    }
    if (macro === "TRIM" && params.length >= 1) {
        return rest(0).trim().replace(/\s+/g, ' ');
    }
    if (macro === "REPLACE" && params.length >= 3) {
        return params[0] === '' ? rest(2) : rest(2).split(params[0]).join(params[1]);
    }
    if (macro === "HEX2DEC" && params.length >= 1) {
        const value = parseBigInt(rest(0), true);
        if (value === undefined) {
            console.warn("HEX2DEC macro error. Invalid hexadecimal number.", rest(0));
            return '';
        }
        return value.toString();
    }
    if (macro === "DEC2HEX" && params.length >= 1) {
        const value = parseBigInt(rest(0), false);
        if (value === undefined) {
            console.warn("DEC2HEX macro error. Invalid number.", rest(0));
            return '';
        }
        return value.toString(16).toUpperCase();
    }
    return undefined;
}

export { resolveMacros, resolveMacro, resolveVariables, parseDate, formatDate, addToDate };
