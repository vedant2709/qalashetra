import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
// Route guards are tiny and used in render logic — keep them eager.
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import ArtistRoute from "./components/ArtistRoute";
import ScrollToTop from "./components/ScrollToTop";
import PageLoader from "./components/PageLoader";

// Everything else is code-split, so a visitor only downloads the chunks for the
// pages they actually open (clients never pull the admin/artist bundles).
const Layout = lazy(() => import("./components/Layout"));
const AdminLayout = lazy(() => import("./components/AdminLayout"));
const ArtistLayout = lazy(() => import("./components/ArtistLayout"));
const Landing = lazy(() => import("./pages/Landing"));
const Services = lazy(() => import("./pages/Services"));
const ServiceDetails = lazy(() => import("./pages/ServiceDetails"));
const Login = lazy(() => import("./pages/Login"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Book = lazy(() => import("./pages/Book"));
const Checkout = lazy(() => import("./pages/Checkout"));
const MyBookings = lazy(() => import("./pages/MyBookings"));
const ArtistDashboard = lazy(() => import("./pages/ArtistDashboard"));
const ArtistProfile = lazy(() => import("./pages/ArtistProfile"));
const AdminQueue = lazy(() => import("./pages/admin/AdminQueue"));
const AdminLeads = lazy(() => import("./pages/admin/AdminLeads"));
const AdminArtists = lazy(() => import("./pages/admin/AdminArtists"));
const AdminPromos = lazy(() => import("./pages/admin/AdminPromos"));
const AdminEarnings = lazy(() => import("./pages/admin/AdminEarnings"));

export default function App() {
  const { loading, user } = useAuth();
  const artistHome = user?.artistApproval === "approved" ? "/artist/dashboard" : "/artist/profile";

  if (loading) {
    return <PageLoader />;
  }

  return (
    <Suspense fallback={<PageLoader />}>
    <ScrollToTop />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/services" element={<Services />} />
      <Route path="/services/:key" element={<ServiceDetails />} />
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
    </Suspense>
  );
}
