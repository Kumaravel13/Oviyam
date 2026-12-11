import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import type { Role } from "@oviyam/shared";
import { useSession, homeFor } from "../lib/session";
import { PublicShell } from "../layouts/PublicShell";
import { WorkspaceShell } from "../layouts/WorkspaceShell";
import { Spinner } from "../components/ui";
import { Landing } from "../pages/Landing";
import { PhotographerProfile } from "../pages/PhotographerProfile";
import { Locations } from "../pages/Locations";
import { Login } from "../pages/Login";
import { Register } from "../pages/Register";
import { Join } from "../pages/Join";
import { JoinPartner } from "../pages/JoinPartner";
import { PartnerHub } from "../pages/PartnerHub";
import { Bookings } from "../pages/Bookings";
import { AccountProfile } from "../pages/AccountProfile";
import { BookingNew } from "../pages/BookingNew";
import { AlbumDetail } from "../pages/AlbumDetail";
import { Studio } from "../pages/Studio";
import { AdminOverview } from "../pages/AdminOverview";
import { AdminVerification } from "../pages/AdminVerification";
import { AdminOrders } from "../pages/AdminOrders";
import { AdminLocations } from "../pages/AdminLocations";
import { AdminAudit } from "../pages/AdminAudit";
import { AdminHandover } from "../pages/AdminHandover";
import { AdminMessages } from "../pages/AdminMessages";
import { DesignerWorkspace } from "../pages/DesignerWorkspace";
import { DeliveryWorkspace } from "../pages/DeliveryWorkspace";
import { NotFound } from "../pages/NotFound";

function Protected({ roles }: { roles: Role[] }) {
  const { user, loading } = useSession();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner label="Opening your workspace" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicShell />}>
        <Route index element={<Landing />} />
        <Route path="photographers/:slug" element={<PhotographerProfile />} />
        <Route path="locations" element={<Locations />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="join" element={<Join />} />
        <Route path="join/partner" element={<JoinPartner />} />
      </Route>

      <Route element={<Protected roles={["customer"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="bookings" element={<Bookings />} />
          <Route path="book/new/:photographerId" element={<BookingNew />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["customer", "photographer", "admin", "designer", "delivery", "printer"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="albums/:id" element={<AlbumDetail />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["photographer"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="studio" element={<Studio />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["admin"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="admin" element={<AdminOverview />} />
          <Route path="admin/verification" element={<AdminVerification />} />
          <Route path="admin/locations" element={<AdminLocations />} />
          <Route path="admin/orders" element={<AdminOrders />} />
          <Route path="admin/handover" element={<AdminHandover />} />
          <Route path="admin/messages" element={<AdminMessages />} />
          <Route path="admin/audit" element={<AdminAudit />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["designer"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="designer" element={<DesignerWorkspace />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["customer", "designer", "delivery", "printer"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="profile" element={<AccountProfile />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["printer", "delivery"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="partner" element={<PartnerHub />} />
        </Route>
      </Route>

      <Route element={<Protected roles={["delivery"]} />}>
        <Route element={<WorkspaceShell />}>
          <Route path="delivery" element={<DeliveryWorkspace />} />
        </Route>
      </Route>

      <Route element={<PublicShell />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
