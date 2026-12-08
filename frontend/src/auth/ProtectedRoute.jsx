// HOMESPACE - PROTECTED ROUTES

import { Navigate } from "react-router-dom";

export default function ProtectedRoute({
  children,
  allowedRoles = [],
}) {
  // Get the logged-in user's token and role
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // STEP 1: Redirect users who are not logged in
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // STEP 2: Restrict dashboard access by role
  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(role)
  ) {
    return <Navigate to="/" replace />;
  }

  // STEP 3: Allow the correct user to open the page
  return children;
}