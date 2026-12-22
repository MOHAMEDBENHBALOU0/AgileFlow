import { canContributeToTask, canManageTasks, canUpdateTaskStatus, getMembership } from '../src/utils/taskPermissions';

const workspace = { members: [{ id: 10, role: 'Owner', name: 'Owner' }, { id: 11, role: 'Member', name: 'Member' }] };

describe('task permission presentation helpers', () => {
  test('matches numeric backend member IDs and roles', () => {
    expect(getMembership(workspace, '11').role).toBe('Member');
    expect(canManageTasks(workspace, 10)).toBe(true);
    expect(canManageTasks(workspace, 11)).toBe(false);
    expect(canContributeToTask(workspace, 11)).toBe(true);
  });

  test('allows members to change only their assigned task status', () => {
    expect(canUpdateTaskStatus({ assigneeId: '11' }, workspace, '11')).toBe(true);
    expect(canUpdateTaskStatus({ assigneeId: 10 }, workspace, 11)).toBe(false);
    expect(canUpdateTaskStatus({ assigneeId: 11 }, workspace, 10)).toBe(true);
  });
});
