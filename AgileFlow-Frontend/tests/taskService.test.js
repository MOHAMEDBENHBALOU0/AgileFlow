import { formatAttachmentSize, getAttachmentFileName, getAttachmentMimeType, getAttachmentValidationError, isSupportedAttachment, normalizeAttachment, normalizeComment, normalizeTask, toTaskPayload } from '../src/services/taskService';

describe('task service mappings', () => {
  test('normalizes task IDs, nested assignee and dates', () => {
    expect(normalizeTask({ id: '4', projectId: '9', title: 'Task', priority: 'High', status: 'In Progress', assignee: { id: '3', fullName: 'Alex', email: 'a@example.com' }, start_date: '2026-12-01', deadline: null })).toMatchObject({
      id: 4, projectId: 9, assigneeId: 3, startDate: '2026-12-01', deadline: '', assignee: { id: 3, name: 'Alex' },
    });
  });

  test('maps frontend task fields to backend snake_case', () => {
    expect(toTaskPayload({ title: 'Task', description: '', priority: 'Medium', status: 'To Do', assigneeId: '3', startDate: '2026-12-01', deadline: '' })).toEqual({
      title: 'Task', description: null, priority: 'Medium', status: 'To Do', assignee_id: 3, start_date: '2026-12-01', deadline: null,
    });
  });

  test('normalizes comments and attachment metadata', () => {
    expect(normalizeComment({ id: '2', taskId: '4', authorId: '3', authorName: 'Alex', body: 'Hello' })).toMatchObject({ id: 2, taskId: 4, authorId: 3, text: 'Hello' });
    expect(normalizeAttachment({ id: '8', taskId: '4', fileName: 'spec.pdf', mimeType: 'application/pdf', fileSize: '12' })).toMatchObject({ id: 8, taskId: 4, name: 'spec.pdf', type: 'application/pdf', fileSize: 12 });
  });

  test('matches backend attachment MIME and size restrictions', () => {
    expect(isSupportedAttachment({ name: 'spec.pdf', mimeType: 'application/pdf', size: 1024 })).toBe(true);
    expect(isSupportedAttachment({ name: 'spec.pdf', mimeType: 'text/plain', size: 1024 })).toBe(false);
    expect(isSupportedAttachment({ name: 'spec.pdf', mimeType: 'application/pdf', size: 10 * 1024 * 1024 + 1 })).toBe(false);
    expect(formatAttachmentSize(1024 * 1024)).toBe('1.0 MB');
  });

  test('accepts Android generic MIME values using the safe extension fallback', () => {
    const asset = { name: 'report.pdf', mimeType: 'application/octet-stream', size: 1024 };
    expect(isSupportedAttachment(asset)).toBe(true);
    expect(getAttachmentMimeType(asset)).toBe('application/pdf');
    expect(getAttachmentValidationError({ name: 'report.exe', mimeType: 'application/octet-stream', size: 1024 })).toMatch(/Unsupported file format/);
    expect(getAttachmentValidationError({ name: 'report.pdf', mimeType: 'application/octet-stream', size: 10 * 1024 * 1024 + 1 })).toMatch(/too large/);
  });

  test('normalizes Android providers that return fileName instead of name', () => {
    const asset = { fileName: 'invoice.PDF', mimeType: 'application/octet-stream', size: 1024, uri: 'content://provider/opaque-id' };
    expect(getAttachmentFileName(asset)).toBe('invoice.PDF');
    expect(isSupportedAttachment(asset)).toBe(true);
    expect(getAttachmentMimeType(asset)).toBe('application/pdf');
  });
});
