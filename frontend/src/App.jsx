import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import AdminLayout from "./components/AdminLayout";
import ArtistRoute from "./components/ArtistRoute";
import ArtistLayout from "./components/ArtistLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import VerifyEmail from "./pages/VerifyEmail";
import Book from "./pages/Book";
import Checkout from "./pages/Checkout";
import MyBookings from "./pages/MyBookings";
import ArtistDashboard from "./pages/ArtistDashboard";
import ArtistProfile from "./pages/ArtistProfile";
import AdminQueue from "./pages/admin/AdminQueue";
import AdminLeads from "./pages/admin/AdminLeads";
import AdminArtists from "./pages/admin/AdminArtists";
import AdminPromos from "./pages/admin/AdminPromos";
import AdminEarnings from "./pages/admin/AdminEarnings";

export default function App() {
  const { loading, user } = useAuth();
  const artistHome = user?.artistApproval === "approved" ? "/artist/dashboard" : "/artist/profile";

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-on-surface-variant">Loading…</div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/verify-email" element={<VerifyEmail />} />

      {/* Public: explore the catalog + configure a booking without an account.
          Auth is only required when the user commits (Confirm → create booking). */}
      <Route element={<Layout />}>
        <Route path="/book" element={<Book />} />
      </Route>

      {/* Protected: anything tied to a specific account. */}
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/checkout/:id" element={<Checkout />} />
        <Route path="/bookings" element={<MyBookings />} />
      </Route>

      <Route
        element={
          <ArtistRoute>
            <ArtistLayout />
          </ArtistRoute>
        }
      >
        <Route path="/artist" element={<Navigate to={artistHome} replace />} />
        <Route path="/artist/dashboard" element={<ArtistDashboard />} />
        <Route path="/artist/profile" element={<ArtistProfile />} />
      </Route>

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
        <Route path="/admin/promos" element={<AdminPromos />} />
        <Route path="/admin/earnings" element={<AdminEarnings />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
