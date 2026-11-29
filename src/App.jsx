import React from 'react';
import { Show, SignInButton, CreateOrganization } from '@clerk/react';
import { DateFormatContext } from './dates';
import { FeedbackProvider } from './Feedback';
import useDashboard from './dashboard/useDashboard';
import DesktopDashboard from './dashboard/DesktopDashboard';
import PhoneApp from './dashboard/PhoneApp';
import DashboardDialogs from './dashboard/DashboardDialogs';

// The signed-in app. Data and actions live in useDashboard (src/dashboard/useDashboard.js);
// the screens are in src/dashboard/ (desktop sections, phone tabs, project form, time tracking).
const ProjectDashboard = () => {
  const d = useDashboard();
  const { user, organization, supabase, isPhone, dateFormat } = d;

  return (
    <DateFormatContext.Provider value={dateFormat}>
      <Show when="signed-out">
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-8">
          <div className="bg-white p-10 rounded-xl shadow-md border border-slate-200 text-center max-w-sm">
            <h1 className="text-2xl font-bold text-slate-800 mb-2">SQNCE</h1>
            <p className="text-slate-600 mb-6">Please sign in to view your projects</p>
            <SignInButton mode="modal">
              <button className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors shadow-lg">
                Sign In
              </button>
            </SignInButton>
          </div>
        </div>
      </Show>
      <Show when="signed-in">
      {!organization ? (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-8">
          <div className="bg-white p-10 rounded-xl shadow-md border border-slate-200 text-center">
            <h1 className="text-2xl font-bold text-slate-800 mb-2">Create Your Team</h1>
            <p className="text-slate-600 mb-6">Set up an organization to start adding projects</p>
            <CreateOrganization />
          </div>
        </div>
      ) : (
      <FeedbackProvider supabase={supabase} orgId={organization.id} user={user} isPhone={isPhone}>
      {isPhone ? (
        <>
          <PhoneApp d={d} />
          <DashboardDialogs d={d} />
        </>
      ) : (
        <DesktopDashboard d={d} />
      )}
      </FeedbackProvider>
      )}
      </Show>
    </DateFormatContext.Provider>
  );
};

export default ProjectDashboard;
