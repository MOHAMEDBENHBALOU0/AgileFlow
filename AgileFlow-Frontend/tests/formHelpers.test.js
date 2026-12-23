import { formatCalendarDate, formatRelativeTime, getInitials, isPastDate } from '../src/utils/formatters';
import { validateNewPassword, validateTask } from '../src/utils/validation';

const now = new Date(2026, 11, 22, 12, 0);

test('formats dates and relative times', () => {
  expect(formatCalendarDate('2026-12-05')).toBe('Dec 5, 2026');
  expect(formatCalendarDate(null, 'No deadline')).toBe('No deadline');
  expect(formatRelativeTime(new Date(2026, 11, 22, 11, 18), now)).toBe('42 min ago');
  expect(getInitials('Alex Carter')).toBe('AC');
});

test('a deadline is overdue only after its own day', () => {
  expect(isPastDate('2026-12-21', now)).toBe(true);
  expect(isPastDate('2026-12-22', now)).toBe(false);
  expect(isPastDate(null, now)).toBe(false);
});

test('reports the first problem of a form by field', () => {
  const task = { title: 'Ship it', assigneeId: 3, startDate: '2026-12-10', deadline: '' };
  expect(validateTask(task)).toBeNull();
  expect(validateTask({ ...task, title: ' ' })).toHaveProperty('title');
  expect(validateTask({ ...task, assigneeId: '' })).toHaveProperty('assigneeId');
  expect(validateTask({ ...task, deadline: '2026-12-01' })).toHaveProperty('deadline');
  expect(validateNewPassword('Abcdefg1', 'Abcdefg2')).toHaveProperty('confirmPassword');
});
