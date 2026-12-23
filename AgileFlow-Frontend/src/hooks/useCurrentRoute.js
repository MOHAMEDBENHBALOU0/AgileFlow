import { useEffect, useState } from 'react';
import { navigationRef } from '../navigation/navigationRef';

const readRoute = () => (navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined);

// The header and drawer live outside the stack, so they follow the container ref.
export default function useCurrentRoute() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const update = () => setRoute(readRoute());
    const unsubscribeState = navigationRef.addListener('state', update);
    const unsubscribeReady = navigationRef.addListener('ready', update);
    update();
    return () => { unsubscribeState(); unsubscribeReady(); };
  }, []);

  return route;
}
