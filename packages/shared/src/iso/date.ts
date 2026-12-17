/**
 * ISO 8601 calendar dates at day, month or year precision: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`.
 *
 * Reduced precision is allowed on purpose: a document that only says "kwiecień 2027" should be
 * reported as `2027-04` rather than with an invented day (brief: "Model nie zgaduje").
 */
const ISO_DATE_PATTERN = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

const MIN_YEAR = 1000;
const MAX_YEAR = 9999;

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const [, yearPart, monthPart, dayPart] = match;
  const year = Number(yearPart);
  if (year < MIN_YEAR || year > MAX_YEAR) {
    return false;
  }
  if (monthPart === undefined) {
    return true;
  }

  const month = Number(monthPart);
  if (month < 1 || month > 12) {
    return false;
  }
  if (dayPart === undefined) {
    return true;
  }

  const day = Number(dayPart);
  return day >= 1 && day <= daysInMonth(year, month);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}
