import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** @typedef {{code: string, title: string, sections: number}} Course */
/** @typedef {{name: string, courses: Course[]}} School */
/** @typedef {{asOf: string, doctoralChairAssignments: number, schools: School[]}} History */

/** @param {number} count */
const label = count => `${count} section${count === 1 ? '' : 's'}`;

/**
 * Only public course aggregates belong in the static site. Doctoral assignments
 * are tracked separately and never contribute to teaching totals.
 * @param {History} history
 * @param {(value: string) => string} escape
 */
export function teachingFields({ schools, asOf, doctoralChairAssignments }, escape) {
  if (!Number.isSafeInteger(doctoralChairAssignments) || doctoralChairAssignments < 0) {
    throw new Error('Invalid doctoral chair count');
  }
  const institutions = new Set();
  let sections = 0;
  let courses = 0;
  const rows = schools.map(school => {
    if (!school.name.trim() || institutions.has(school.name) || !school.courses.length) {
      throw new Error('Expected a unique institution with at least one course');
    }
    institutions.add(school.name);
    const codes = new Set();
    let total = 0;
    const items = school.courses.map(course => {
      const { code, title, sections: count } = course;
      if (!code.trim() || codes.has(code) || !title.trim() || !Number.isSafeInteger(count) || count < 1) {
        throw new Error(`Invalid or duplicate course at ${school.name}: ${code}`);
      }
      codes.add(code);
      total += count;
      return `<li><span>${escape(code)}</span>${escape(title)}<span>${label(count)}</span></li>`;
    });
    courses += codes.size;
    sections += total;
    return `<details>
      <summary>${escape(school.name)}<span>${label(total)}</span></summary>
      <ul class="classes">
        ${items.join('\n        ')}
      </ul>
    </details>`;
  });
  return {
    asOf: escape(asOf), chairs: String(doctoralChairAssignments), institutions: String(institutions.size),
    sections: String(sections), courses: String(courses), schools: rows.join('\n    '),
  };
}

/** @param {string} root @param {(value: string) => string} escape */
export async function academicFields(root, escape) {
  const [data, book] = await Promise.all(['teaching.json', 'academic-book.svg'].map(
    file => readFile(resolve(root, 'src', file), 'utf8')
  ));
  return { ...teachingFields(JSON.parse(data), escape), book };
}
