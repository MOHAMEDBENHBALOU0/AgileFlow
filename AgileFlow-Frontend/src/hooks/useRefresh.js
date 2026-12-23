import { useCallback, useState } from 'react';

// Pull-to-refresh state that ignores background reloads.
export default function useRefresh(load) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  }, [load]);
  return { refreshing, onRefresh };
}
