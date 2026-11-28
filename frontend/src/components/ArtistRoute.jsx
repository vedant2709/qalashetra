import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ArtistRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "artist") return <Navigate to="/book" replace />;
  return children;
}
