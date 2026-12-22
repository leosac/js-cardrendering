import {afterAll, afterEach, beforeAll, describe, expect, jest, test} from '@jest/globals';
import { resolveMacros, resolveMacro } from './macros';

// Tuesday 22 December 2026, 10:30:05 local time
const NOW = new Date(2026, 11, 22, 10, 30, 5);

beforeAll(() => {
    jest.useFakeTimers({now: NOW});
});

afterAll(() => {
    jest.useRealTimers();
});

afterEach(() => {
    jest.restoreAllMocks();
});

const resolve = (text, data) => resolveMacros(text, data);

function expectWarning(text, data) {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const result = resolve(text, data);
    expect(warn).toHaveBeenCalled();
    return result;
}

describe('nesting and card data', () => {
    test('resolves the inner macros first', () => {
        expect(resolve('$UPP($SUB(0,3,%%Name))', {name: 'jean'})).toBe('JEA');
        expect(resolve('$DATE(DD/MM/YYYY,$ADDDATE(2,years,))')).toBe('22/12/2028');
        expect(resolve('Valid until $DATE(DD/MM/YYYY,$ADDDATE(-1,day,$ADDDATE(2,years,%%Issue)))', {issue: '2026-03-01'})).toBe('Valid until 29/02/2028');
    });

    test('never resolves the macros and variables of the card data', () => {
        expect(resolve('$LOW(%%Name)', {name: '$UPP(x) %%Other'})).toBe('$upp(x) %%other');
        expect(resolve('%%Name', {name: '$UPP(x)'})).toBe('$UPP(x)');
    });

    test('commas and parentheses of the card data do not split the arguments', () => {
        expect(resolve('$IF(%%A,a,yes,no)', {a: 'a,b'})).toBe('no');
        expect(resolve('$IF(%%A,x,yes,no)', {a: 'x'})).toBe('yes');
        expect(resolve('$UPP(%%A)', {a: 'b)c,d'})).toBe('B)C,D');
    });

    test('keeps parentheses that are not macros', () => {
        expect(resolve('$UPP(dupont (jean))')).toBe('DUPONT (JEAN)');
        expect(resolve('Price $5 (approx)')).toBe('Price $5 (approx)');
    });

    test('keeps unknown and unclosed macros as they are', () => {
        expect(expectWarning('a $NOPE(%%X) b', {x: 1})).toBe('a $NOPE(%%X) b');
        expect(resolve('$UPP(abc')).toBe('$UPP(abc');
        expect(resolve('$UPP(abc $LOW(DEF)')).toBe('$UPP(abc def');
    });

    test('a macro alone keeps the type of its result', () => {
        expect(resolve('$TIMESTAMP(2023/01/01)')).toBe(1672531200);
        expect(resolve('$AGE(2000-01-01)')).toBe(26);
        expect(resolve(' $AGE(2000-01-01)')).toBe(' 26');
    });

    test('former single macro behaviors are unchanged', () => {
        expect(resolve('$EXPLODE(1,%%MyField)', {myfield: 'AA,BB,CC,DD'})).toBe('BB');
        expect(resolve('$EXPLODE(1,;,a;b)')).toBe('b');
        expect(resolve('$CONTAINS(C,Test A or B,Success,Error)')).toBe('Error');
        expect(resolve('$SUB(1,2,a,bcd)')).toBe(',b');
        expect(resolve('%%First $UPP(%%Last)', {first: 'Jane', last: 'Doe'})).toBe('Jane DOE');
    });

    test('the former single macro resolution resolves the variables of the arguments', () => {
        expect(resolveMacro('UPP', ['x'])).toBe('X');
    });
});

describe('$DATE', () => {
    test.each([
        ['DD/MM/YYYY', '2026-03-05', '05/03/2026'],
        ['D/M/YY', '2026-03-05', '5/3/26'],
        ['YYYY-MM-DD HH:mm:ss', '2026-03-05 07:08:09', '2026-03-05 07:08:09'],
        ['H[h]mm', '2026-03-05T07:08', '7h08'],
        // Commas in the format: the date is the last argument
        ['DD, MM, YYYY', '2026/3/5', '05, 03, 2026'],
        ['[Issued] DD.MM.YYYY', '2026-12-31', 'Issued 31.12.2026'],
        // Unix timestamp, shown in local time
        ['DD/MM/YYYY HH:mm', String(new Date(2023, 0, 1, 12, 5).getTime() / 1000), '01/01/2023 12:05']
    ])('formats with %s the date %s', (format, date, expected) => {
        expect(resolve(`$DATE(${format},${date})`)).toBe(expected);
    });

    test('a calendar date is the same day whatever the time zone', () => {
        expect(resolve('$DATE(DD/MM/YYYY,2026-01-01)')).toBe('01/01/2026');
        expect(resolve('$DATE(DD/MM/YYYY,2026-12-31)')).toBe('31/12/2026');
    });

    test('a date with a time zone is shown in local time', () => {
        const date = new Date(Date.parse('2026-06-15T12:00:00Z'));
        const pad = value => String(value).padStart(2, '0');
        expect(resolve('$DATE(DD/MM/YYYY HH:mm,2026-06-15T12:00:00Z)')).toBe(
            `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/2026 ${pad(date.getHours())}:${pad(date.getMinutes())}`);
    });

    test('without a date, or with a blank one, it is now', () => {
        expect(resolve('$DATE(DD/MM/YYYY)')).toBe('22/12/2026');
        expect(resolve('$DATE(DD/MM/YYYY HH:mm,)')).toBe('22/12/2026 10:30');
        expect(resolve('$DATE(DD/MM/YYYY, )')).toBe('22/12/2026');
    });

    test('empty card data or a failed date is not now, so that no wrong date is printed', () => {
        expect(expectWarning('[$DATE(DD/MM/YYYY,%%Missing)]')).toBe('[]');
        expect(expectWarning('[$DATE(DD/MM/YYYY,%%Issue)]', {issue: ' '})).toBe('[]');
        expect(expectWarning('[$DATE(DD/MM/YYYY,$ADDDATE(1,year,%%Issue))]', {issue: '2026-02-30'})).toBe('[]');
        expect(expectWarning('[$ADDDATE(1,year,%%Issue)]', {})).toBe('[]');
    });

    test.each(['2026-02-30', '2026-13-01', 'tomorrow', '31/12/2026', '2026-01-01 25:00'])('is empty for the invalid date %s', (date) => {
        expect(expectWarning(`[$DATE(DD/MM/YYYY,${date})]`)).toBe('[]');
    });
});

describe('$ADDDATE', () => {
    test.each([
        ['2,years,2026-12-22', '2028-12-22'],
        ['1,month,2026-01-31', '2026-02-28'],
        ['1,month,2028-01-31', '2028-02-29'],
        ['1,year,2028-02-29', '2029-02-28'],
        ['4,years,2028-02-29', '2032-02-29'],
        ['-1,month,2026-03-31', '2026-02-28'],
        ['-13,months,2026-01-15', '2024-12-15'],
        ['30,days,2026-12-22', '2027-01-21'],
        ['-1,DAY,2026-03-01', '2026-02-28'],
        ['2,weeks,2026-12-22', '2027-01-05'],
        [' 3 , Years , 2026/1/2 ', '2029-01-02'],
        // A date with a time keeps it
        ['1,day,2026-12-31 23:30', '2027-01-01T23:30:00'],
        // Today
        ['1,day,', '2026-12-23'],
        ['1,day', '2026-12-23']
    ])('adds %s', (args, expected) => {
        expect(resolve(`$ADDDATE(${args})`)).toBe(expected);
    });

    test.each(['two,years,2026-01-01', '1.5,years,2026-01-01', ',years,2026-01-01', '1,hours,2026-01-01', '1,years,someday'])('is empty for the invalid arguments %s', (args) => {
        expect(expectWarning(`[$ADDDATE(${args})]`)).toBe('[]');
    });
});

describe('$AGE', () => {
    test.each([
        ['2000-12-22', 26],
        ['2000-12-23', 25],
        ['2008-12-22', 18],
        ['2008-12-23', 17],
        ['1990-01-01', 36],
        // The holder data is used as a date, with a time or a timestamp
        ['1990-01-01 08:00', 36]
    ])('of someone born on %s is %s', (birth, age) => {
        expect(resolve(`$AGE(${birth})`)).toBe(age);
    });

    test('of someone born on 29/02 grows on 01/03 when the year is not a leap year', () => {
        jest.setSystemTime(new Date(2027, 1, 28, 12));
        expect(resolve('$AGE(2008-02-29)')).toBe(18);
        jest.setSystemTime(new Date(2027, 2, 1, 12));
        expect(resolve('$AGE(2008-02-29)')).toBe(19);
        jest.setSystemTime(new Date(2028, 1, 29, 12));
        expect(resolve('$AGE(2008-02-29)')).toBe(20);
        jest.setSystemTime(NOW);
    });

    test('can be compared, to show a mention to adults only', () => {
        expect(resolve('$IF($AGE(%%Birth),17,Minor,)', {birth: '2009-01-01'})).toBe('Minor');
    });

    test.each(['', 'unknown'])('is empty without a valid birth date: "%s"', (birth) => {
        expect(expectWarning(`[$AGE(${birth})]`)).toBe('[]');
    });
});

describe('text macros', () => {
    test.each([
        ['$DEFAULT(N/A,%%Department)', {department: 'Sales'}, 'Sales'],
        ['$DEFAULT(N/A,%%Department)', {department: ''}, 'N/A'],
        ['$DEFAULT(N/A,%%Department)', {department: '   '}, 'N/A'],
        ['$DEFAULT(N/A,%%Department)', {}, 'N/A'],
        ['$DEFAULT(,%%Department)', {}, ''],
        ['Department: $DEFAULT(-,%%Department)', {department: 'R&D, Lab'}, 'Department: R&D, Lab'],

        ['$IF(%%Level,Visitor,Escort required,Staff)', {level: 'Visitor'}, 'Escort required'],
        ['$IF(%%Level,Visitor,Escort required,Staff)', {level: 'Visitor Escort'}, 'Staff'],
        ['$IF(%%Level,Visitor,Escort required,Staff)', {level: 'visitor'}, 'Staff'],
        ['$IF(%%Level,Visitor,Escort required)', {level: 'Staff'}, ''],
        ['$IF(%%Level,,No level,%%Level)', {level: ''}, 'No level'],

        ['$PAD(6,0,%%Number)', {number: '123'}, '000123'],
        ['$PAD(6,,%%Number)', {number: '123'}, '000123'],
        ['$PAD(6,*,%%Number)', {number: '1234567'}, '1234567'],
        ['$PAD(-5,.,%%Number)', {number: '12'}, '12...'],
        ['$PAD(4, ,%%Number)', {number: '1'}, '   1'],

        ['$PROPER(%%Name)', {name: 'jean-pierre DUPONT'}, 'Jean-Pierre Dupont'],
        ['$PROPER(%%Name)', {name: "o'neil  ÉLODIE"}, "O'Neil  Élodie"],
        ['$PROPER(%%Name)', {name: ''}, ''],

        ['$INITIALS(%%Name)', {name: 'John Doe'}, 'JD'],
        ['$INITIALS(%%Name)', {name: ' jean-pierre  dupont '}, 'JPD'],
        ['$INITIALS(%%Name)', {name: 'élodie (Lily) Martin'}, 'ÉLM'],
        ['$INITIALS(%%Name)', {name: ''}, ''],

        ['[$TRIM(%%Name)]', {name: '  Jane \t  Doe \n'}, '[Jane Doe]'],

        ['$REPLACE(-,,%%Phone)', {phone: '06-12-34-56-78'}, '0612345678'],
        ['$REPLACE(.,/,%%Date)', {date: '22.12.2026'}, '22/12/2026'],
        ['$REPLACE(,x,%%Text)', {text: 'abc'}, 'abc'],
        ['$REPLACE( ,_,%%Text)', {text: 'a b, c'}, 'a_b,_c']
    ])('%s with %j is %s', (text, data, expected) => {
        expect(resolve(text, data)).toBe(expected);
    });

    test('a value from the card data is combined with other macros', () => {
        expect(resolve('$PAD(8,0,$DEC2HEX(%%Number))', {number: '255'})).toBe('000000FF');
        expect(resolve('$UPP($DEFAULT(visitor,$TRIM(%%Level)))', {level: '  '})).toBe('VISITOR');
    });
});

describe('number base macros', () => {
    test.each([
        ['$HEX2DEC(%%Uid)', {uid: 'FF'}, '255'],
        ['$HEX2DEC(%%Uid)', {uid: '0x00ff'}, '255'],
        ['$HEX2DEC(%%Uid)', {uid: '04:A2:3B:1C:5D:80:00'}, '1304274669502464'],
        ['$HEX2DEC(%%Uid)', {uid: '04 a2 3b 1c 5d 80 00'}, '1304274669502464'],
        // Above Number.MAX_SAFE_INTEGER
        ['$HEX2DEC(%%Uid)', {uid: 'FFFFFFFFFFFFFFFF'}, '18446744073709551615'],
        ['$DEC2HEX(%%Number)', {number: '255'}, 'FF'],
        ['$DEC2HEX(%%Number)', {number: ' 1304274669502464 '}, '4A23B1C5D8000'],
        ['$DEC2HEX(%%Number)', {number: '18446744073709551615'}, 'FFFFFFFFFFFFFFFF'],
        ['$DEC2HEX(%%Number)', {number: '0'}, '0']
    ])('%s with %j is %s', (text, data, expected) => {
        expect(resolve(text, data)).toBe(expected);
    });

    test.each([
        ['$HEX2DEC(%%Uid)', {uid: 'XYZ'}],
        ['$HEX2DEC(%%Uid)', {uid: ''}],
        ['$DEC2HEX(%%Number)', {number: '12.5'}],
        ['$DEC2HEX(%%Number)', {number: '-1'}],
        ['$DEC2HEX(%%Number)', {number: 'FF'}]
    ])('%s with %j is empty', (text, data) => {
        expect(expectWarning(`[${text}]`, data)).toBe('[]');
    });
});
