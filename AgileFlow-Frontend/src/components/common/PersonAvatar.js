import React from 'react';
import Avatar from './Avatar';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { normalizeImageUrl } from '../../utils/imageUrl';

// The avatar of a user, wherever that user appears. It reads the signed-in user and the
// loaded workspace members first, so a new photo shows everywhere at once. `avatarUrl`
// is what the current record carries and covers people who have left the workspace.
export default function PersonAvatar({ userId, avatarUrl, ...props }) {
  const { user } = useAuthentication();
  const { workspaces } = useWorkspace();
  const id = Number(userId);
  const known = Number(user?.id) === id
    ? user
    : workspaces.flatMap((workspace) => workspace.members || []).find((member) => Number(member.id) === id);
  return <Avatar {...props} uri={normalizeImageUrl(known ? known.avatarUrl : avatarUrl)} />;
}
