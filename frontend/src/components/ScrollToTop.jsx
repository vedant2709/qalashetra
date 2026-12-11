import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// SPA routing keeps the previous scroll position; reset to top on every route
// change so pages always open from the top (especially noticeable on mobile).
export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}
