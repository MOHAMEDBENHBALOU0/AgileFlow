import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const NavigationDrawerContext = createContext(null);

export function NavigationDrawerProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const openDrawer = useCallback(() => setIsOpen(true), []);
  const closeDrawer = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ isOpen, openDrawer, closeDrawer }), [isOpen, openDrawer, closeDrawer]);
  return <NavigationDrawerContext.Provider value={value}>{children}</NavigationDrawerContext.Provider>;
}

export function useNavigationDrawer() {
  const context = useContext(NavigationDrawerContext);
  if (!context) throw new Error('useNavigationDrawer must be used inside NavigationDrawerProvider');
  return context;
}
