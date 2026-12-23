import { useMemo, useState } from 'react';

const initialFilters = { search: '', status: 'All', priority: 'All', assignee: 'All' };

export default function useTaskFilters(tasks) {
  const [filters, setFilters] = useState(initialFilters);
  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const { search, status, priority, assignee } = filters;

  const filteredTasks = useMemo(() => tasks.filter((task) => (
    task.title.toLowerCase().includes(search.trim().toLowerCase())
      && (status === 'All' || task.status === status)
      && (priority === 'All' || task.priority === priority)
      && (assignee === 'All' || task.assigneeId === Number(assignee))
  )), [tasks, search, status, priority, assignee]);

  return {
    filters,
    filteredTasks,
    setFilter,
    activeCount: [status, priority, assignee].filter((value) => value !== 'All').length,
    clearFilters: () => setFilters(initialFilters),
  };
}
