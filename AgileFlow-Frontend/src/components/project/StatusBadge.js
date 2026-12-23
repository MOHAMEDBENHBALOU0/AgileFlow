import React from 'react';
import Badge from '../common/Badge';

const looks = {
  Active: { tone: 'success', icon: 'activity' },
  Completed: { tone: 'indigo', icon: 'check-circle' },
  'On Hold': { tone: 'warning', icon: 'clock' },
};

export default function StatusBadge({ status }) {
  const look = looks[status] || looks.Active;
  return <Badge label={status} tone={look.tone} icon={look.icon} />;
}
