import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import AdminLayout from "./components/AdminLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Book from "./pages/Book";
import MyBookings from "./pages/MyBookings";
import ArtistHome from "./pages/ArtistHome";
import AdminQueue from "./pages/admin/AdminQueue";
import AdminLeads from "./pages/admin/AdminLeads";
import AdminArtists from "./pages/admin/AdminArtists";

export default function App() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-on-surface-variant">Loading…</div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/book" element={<Book />} />
        <Route path="/bookings" element={<MyBookings />} />
      </Route>

      <Route
        path="/artist"
        element={
          <ProtectedRoute>
            <ArtistHome />
          </ProtectedRoute>
        }
      />

      <Route
        element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }
      >
        <Route path="/admin" element={<Navigate to="/admin/queue" replace />} />
        <Route path="/admin/queue" element={<AdminQueue />} />
        <Route path="/admin/leads" element={<AdminLeads />} />
        <Route path="/admin/artists" element={<AdminArtists />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
