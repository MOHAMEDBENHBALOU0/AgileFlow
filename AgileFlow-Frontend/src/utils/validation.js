import { isValidDate } from './projectProgress';

// Each validator returns null, or the first problem as { field: message }.
export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
export const isValidToken = (value) => /^[a-f0-9]{64}$/i.test(value || '');

export function validateEmail(email) {
  if (!String(email || '').trim()) return { email: 'Enter your email address.' };
  if (!isValidEmail(email)) return { email: 'Enter a valid email address.' };
  return null;
}

export function validateNewPassword(password, confirmPassword) {
  if (!password) return { password: 'Enter a password.' };
  if (password.length < 8) return { password: 'Use at least 8 characters.' };
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { password: 'Use a lowercase letter, an uppercase letter and a number.' };
  }
  if (password !== confirmPassword) return { confirmPassword: 'The passwords do not match.' };
  return null;
}

function validateDates({ startDate, deadline }) {
  if (!isValidDate(startDate)) return { startDate: 'Choose a start date.' };
  if (deadline && !isValidDate(deadline)) return { deadline: 'Choose a valid deadline.' };
  if (deadline && deadline < startDate) return { deadline: 'The deadline cannot be before the start date.' };
  return null;
}

export function validateProject(values) {
  if (!values.name.trim()) return { name: 'Project name is required.' };
  return validateDates(values);
}

export function validateTask(values) {
  if (!values.title.trim()) return { title: 'Title is required.' };
  if (!values.assigneeId) return { assigneeId: 'Select one assignee.' };
  return validateDates(values);
}
