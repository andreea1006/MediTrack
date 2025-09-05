
"use client";

import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DoctorDashboard } from '@/components/dashboard/DoctorDashboard';
import { FrontDeskDashboard } from '@/components/dashboard/FrontDeskDashboard';
import { PatientDashboard } from '@/components/dashboard/PatientDashboard';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const renderDashboard = () => {
    if (loading || !user) {
        return (
             <div className="flex items-center justify-center h-screen">
                <Loader2 className="h-16 w-16 animate-spin text-primary" />
            </div>
        )
    }

    switch (user.role) {
      case 'doctor':
        return <DoctorDashboard />;
      case 'front-desk':
        return <FrontDeskDashboard />;
      case 'patient':
        return <PatientDashboard />;
      default:
        // Redirect to home if role is invalid or user is not found
        router.replace('/');
        return null;
    }
  };

  return (
    <ProtectedRoute>
      {renderDashboard()}
    </ProtectedRoute>
  );
}
