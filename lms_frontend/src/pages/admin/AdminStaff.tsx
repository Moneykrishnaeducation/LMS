import React from 'react';
import { Navigate } from 'react-router-dom';

/**
 * Staff management is now unified directly within the All Users Directory in AdminUsers.
 * Legacy visits to /admin/staff redirect to /admin/users.
 */
export const AdminStaff: React.FC = () => {
  return <Navigate to="/admin/users" replace />;
};

export default AdminStaff;
