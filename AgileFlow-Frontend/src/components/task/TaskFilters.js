import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Chips from '../common/Chips';
import IconButton from '../common/IconButton';
import PremiumButton from '../common/PremiumButton';
import TextField from '../common/TextField';
import { taskPriorities, taskStatuses } from './TaskStatusBadge';
import { createStyles } from '../../context/ThemeContext';
import { layout, radii } from '../../theme';

// Search is always visible; the other filters open on demand.
export default function TaskFilters({ filters, setFilter, activeCount, clearFilters, members = [] }) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  const row = { scroll: true, contentInset: layout.gutter, style: styles.row };
  return (
    <View>
      <View style={styles.search}>
        <TextField icon="search" placeholder="Search tasks" value={filters.search} onChangeText={(value) => setFilter('search', value)} onClear={() => setFilter('search', '')} returnKeyType="search" autoCorrect={false} style={styles.field} />
        <IconButton icon="sliders" variant={expanded || activeCount ? 'accent' : 'surface'} label={`${expanded ? 'Hide' : 'Show'} filters${activeCount ? `, ${activeCount} active` : ''}`} accessibilityState={{ expanded }} style={styles.toggle} onPress={() => setExpanded((current) => !current)}>
          {activeCount ? <View style={styles.count}><Text allowFontScaling={false} style={styles.countText}>{activeCount}</Text></View> : null}
        </IconButton>
      </View>
      {expanded ? (
        <View style={styles.panel}>
          <Chips {...row} label="Status" options={['All', ...taskStatuses]} value={filters.status} onChange={(value) => setFilter('status', value)} />
          <Chips {...row} label="Priority" options={['All', ...taskPriorities]} value={filters.priority} onChange={(value) => setFilter('priority', value)} />
          <Chips {...row} label="Assignee" options={[{ value: 'All', label: 'Everyone' }, ...members.map((member) => ({ value: member.id, label: member.name }))]} value={filters.assignee} onChange={(value) => setFilter('assignee', value)} />
          {activeCount ? <PremiumButton size="sm" variant="ghost" icon="x" label="Clear filters" style={styles.clear} onPress={clearFilters} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  search: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  field: { flex: 1, marginBottom: 0 },
  toggle: { width: 50, height: 50 },
  count: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: radii.pill, backgroundColor: colors.accentViolet, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.onAccent, fontSize: 10, fontWeight: '700' },
  panel: { gap: 12, marginBottom: 14 },
  row: { marginHorizontal: -layout.gutter },
  clear: { alignSelf: 'flex-start' },
}));
