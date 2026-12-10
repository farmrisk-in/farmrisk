"use client";

import { createContext, useState, useEffect, ReactNode } from "react";
import { navigationItems } from "@/constants/navigation";
import { useAuth } from "@/hooks/useAuth";
import { track } from "@/lib/analytics/client";

type pageProp = {
  name: string;
  component: ReactNode;
};

type NavigationContextType = {
  currentPage: pageProp;
  setCurrentPage: (page: string) => void;
  pages: pageProp[];
};

export const NavigationContext = createContext<
  NavigationContextType | undefined
>(undefined);

const pages = navigationItems;

export function NavigationProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [currentPage, setCPage] = useState<pageProp>(navigationItems[0]);

  // If the currently displayed page becomes locked because the auth state
  // changed (sign out, session expiry, …), bounce back to the default page so
  // the UI reflects the current authentication immediately.
  useEffect(() => {
    if (loading) return;
    const foundPage = pages.find((p) => p.name === currentPage.name);
    if (foundPage?.isLocked && !user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCPage(navigationItems[0]);
    }
  }, [loading, user, currentPage.name]);

  // One event per dashboard section the user opens (the app is state-driven,
  // so the URL never changes).
  useEffect(() => {
    track("page_viewed", { page: currentPage.name });
  }, [currentPage.name]);

  const setCurrentPage = (page: string) => {
    const foundPage = pages.find((p) => p.name === page);
    if (foundPage) {
      setCPage(foundPage);
    }
  };

  return (
    <NavigationContext.Provider value={{ currentPage, setCurrentPage, pages }}>
      {children}
    </NavigationContext.Provider>
  );
}
