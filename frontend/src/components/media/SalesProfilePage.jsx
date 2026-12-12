import React from 'react';
import SalesPortalLayout from './SalesPortalLayout';
import EmployeeProfilePage from '../shared/EmployeeProfilePage';

const SalesProfilePage = () => (
  <SalesPortalLayout activeId="profile" bare>
    <EmployeeProfilePage portalLabel="Sales Employee" />
  </SalesPortalLayout>
);

export default SalesProfilePage;
