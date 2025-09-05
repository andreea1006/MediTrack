
"use client";

import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Calendar, Stethoscope, History, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { Badge } from "../ui/badge";
import { useMemo, useState, useEffect } from "react";
import type { Appointment, Service } from "@/lib/types";
import { getAppointmentsByPatientId } from "@/lib/services/appointmentService";
import { getAllServices } from "@/lib/services/serviceService";

export function PatientDashboard() {
  const { user, loading: userLoading } = useAuth();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
        if (!user) return;
        setIsLoading(true);
        try {
            const [appointmentsData, servicesData] = await Promise.all([
                getAppointmentsByPatientId(user.id),
                getAllServices()
            ]);
            setAppointments(appointmentsData);
            setAllServices(servicesData);
        } catch (error) {
            console.error("Error fetching patient dashboard data:", error);
        } finally {
            setIsLoading(false);
        }
    }
    if (!userLoading && user) {
        fetchDashboardData();
    }
  }, [user, userLoading]);

  const { futureAppointments, pastAppointments } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sortedAppointments = [...appointments].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const future = sortedAppointments.filter(a => {
      const apptDate = new Date(a.date);
      return apptDate >= today && a.status === 'scheduled';
    });

    const past = sortedAppointments.filter(a => {
        const apptDate = new Date(a.date);
        return apptDate < today || a.status === 'completed' || a.status === 'cancelled';
    });
    
    return { futureAppointments: future, pastAppointments: past };
  }, [appointments]);

  const getStatusInfo = (status: 'completed' | 'cancelled') => {
        switch (status) {
            case 'completed':
                return { icon: CheckCircle, color: 'text-green-500', label: 'Finalizată' };
            case 'cancelled':
                return { icon: XCircle, color: 'text-red-500', label: 'Anulată' };
        }
    };

  if (isLoading || userLoading) {
    return (
        <div className="flex justify-center items-center h-screen">
            <Loader2 className="h-16 w-16 animate-spin" />
        </div>
    )
  }

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold">Bun venit, {user?.name}!</h1>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Calendar /> Programări viitoare</CardTitle>
          <CardDescription>Aici sunt programările tale. Te rugăm să fii la timp.</CardDescription>
        </CardHeader>
        <CardContent>
          {futureAppointments.length > 0 ? (
            <div className="space-y-4">
              {futureAppointments.map(appt => {
                const appointmentServices = allServices.filter(s => appt.serviceIds.includes(s.id));
                return (
                  <Card key={appt.id} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <p className="font-semibold text-lg">{new Date(appt.date).toLocaleDateString('ro-RO', { year: 'numeric', month: 'long', day: 'numeric' })} la {appt.time}</p>
                      <p className="text-muted-foreground">cu {appt.doctorName}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {appointmentServices.map(s => <Badge variant="secondary" key={s.id}>{s.name}</Badge>)}
                      </div>
                    </div>
                    <Link href={`/history/${appt.id}`}>
                      <Button variant="outline" size="sm">Vezi detalii</Button>
                    </Link>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 px-4 border-2 border-dashed rounded-lg">
              <p className="text-muted-foreground mb-4">Nu ai programări viitoare.</p>
              <Link href="/appointments/book">
                <Button>
                  <Stethoscope className="mr-2 h-4 w-4" /> Programează o consultație
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><History /> Istoric programări</CardTitle>
          <CardDescription>Aici sunt consultațiile tale trecute.</CardDescription>
        </CardHeader>
        <CardContent>
            {pastAppointments.length > 0 ? (
                 <div className="space-y-4">
                    {pastAppointments.slice(0, 5).map(appt => {
                        const status = appt.status === 'scheduled' ? 'completed' : appt.status;
                        const StatusIcon = getStatusInfo(status).icon;
                        const statusLabel = getStatusInfo(status).label;
                        return (
                            <Link href={`/history/${appt.id}`} key={appt.id}>
                                <Card className="p-4 flex justify-between items-center hover:bg-muted/50 transition-colors cursor-pointer">
                                     <div>
                                        <p className="font-semibold">{new Date(appt.date).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })} - cu {appt.doctorName}</p>
                                        <p className="text-sm text-muted-foreground">{allServices.find(s => s.id === appt.serviceIds[0])?.name}{appt.serviceIds.length > 1 ? ` +${appt.serviceIds.length-1}` : ''}</p>
                                     </div>
                                     <Badge variant={appt.status === 'cancelled' ? 'destructive' : 'secondary'} className="capitalize flex items-center gap-1.5 whitespace-nowrap">
                                        <StatusIcon className="w-4 h-4" />
                                        {statusLabel}
                                    </Badge>
                                </Card>
                            </Link>
                        )
                    })}
                     {pastAppointments.length > 5 && (
                        <div className="text-center pt-4">
                           <Link href="/history">
                            <Button variant="outline">Vezi tot istoricul</Button>
                           </Link>
                        </div>
                    )}
                 </div>
            ) : (
                <div className="text-center py-8">
                     <p className="text-muted-foreground">Nu ai încă programări în istoric.</p>
                </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
