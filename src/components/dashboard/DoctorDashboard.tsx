
"use client";

import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Calendar, Users, BriefcaseMedical, Stethoscope, DollarSign, Loader2 } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "../ui/badge";
import { useMemo, useState, useEffect } from "react";
import { parseISO, format } from "date-fns";
import type { Doctor, Appointment, Service } from "@/lib/types";
import { getDoctorByUserId } from "@/lib/services/doctorService";
import { getAppointmentsByDoctorId } from "@/lib/services/appointmentService";
import { getServicesByDoctorId } from "@/lib/services/serviceService";


export function DoctorDashboard() {
  const { user, loading: userLoading } = useAuth();
  
  const [doctorInfo, setDoctorInfo] = useState<Doctor | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
        if (!user) return;
        setIsLoading(true);
        try {
            const doctorData = await getDoctorByUserId(user.id);

            if (doctorData) {
                setDoctorInfo(doctorData);

                const [appointmentsData, servicesData] = await Promise.all([
                    getAppointmentsByDoctorId(doctorData.id),
                    getServicesByDoctorId(doctorData.id)
                ]);

                setAppointments(appointmentsData);
                setAllServices(servicesData);
            }
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
        } finally {
            setIsLoading(false);
        }
    }

    if (!userLoading && user) {
        fetchData();
    }
  }, [user, userLoading]);

  
  const today = new Date().toISOString().split('T')[0];
  
  const todaysAppointments = appointments
    .filter(a => a.date === today && a.status === 'scheduled')
    .sort((a,b) => a.time.localeCompare(b.time));

  const { totalRevenue, monthlyRevenue } = useMemo(() => {
    if (!doctorInfo) return { totalRevenue: 0, monthlyRevenue: 0 };
    
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const completedAppointments = appointments.filter(a => {
        const apptDate = parseISO(a.date);
        return a.status === 'completed' || (apptDate < now && a.status === 'scheduled');
    });

    let totalRevenue = 0;
    let monthlyRevenue = 0;

    completedAppointments.forEach(appt => {
      const apptDate = parseISO(appt.date);
      const apptRevenue = appt.serviceIds.reduce((sum, serviceId) => {
        const service = allServices.find(s => s.id === serviceId);
        return sum + (service?.price || 0);
      }, 0);

      totalRevenue += apptRevenue;
      if(apptDate.getMonth() === currentMonth && apptDate.getFullYear() === currentYear) {
        monthlyRevenue += apptRevenue;
      }
    });

    return { totalRevenue, monthlyRevenue };
  }, [doctorInfo, appointments, allServices]);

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
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Programările de azi</CardTitle>
            <CardDescription>Aveți {todaysAppointments.length} programări astăzi.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/schedule">
              <Button className="w-full">
                <Calendar className="mr-2 h-4 w-4" /> Vizualizează programul
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Gestionează serviciile</CardTitle>
            <CardDescription>Adaugă, editează sau elimină servicii.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/services">
              <Button className="w-full">
                <BriefcaseMedical className="mr-2 h-4 w-4" /> Gestionează serviciile
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Vizualizează pacienții</CardTitle>
            <CardDescription>Accesează dosarele pacienților.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/patients">
              <Button className="w-full">
                <Users className="mr-2 h-4 w-4" /> Vizualizează pacienții
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card className="bg-primary/10 border-primary/40">
           <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Încasări</CardTitle>
            <DollarSign className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{monthlyRevenue} RON</div>
            <p className="text-xs text-muted-foreground">luna aceasta</p>
             <div className="text-lg font-semibold mt-2">{totalRevenue} RON</div>
            <p className="text-xs text-muted-foreground">în total</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Programul de azi</CardTitle>
        </CardHeader>
        <CardContent>
          {todaysAppointments.length > 0 ? (
            <Accordion type="single" collapsible className="w-full">
              {todaysAppointments.map(appt => {
                const appointmentServices = allServices.filter(s => appt.serviceIds.includes(s.id));
                return (
                  <AccordionItem value={appt.id} key={appt.id}>
                    <AccordionTrigger>
                      <div className="flex items-center gap-4 w-full pr-4">
                        <span className="font-mono text-primary text-lg">{appt.time}</span>
                        <span className="font-semibold">{appt.patientName}</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="pl-4 pr-4 pb-4 pt-2 bg-muted/30 rounded-b-md space-y-4">
                        <div>
                          <h4 className="font-semibold flex items-center gap-2 mb-2"><Stethoscope/> Servicii</h4>
                          <div className="flex flex-wrap gap-2">
                            {appointmentServices.map(s => <Badge key={s.id} variant="secondary">{s.name}</Badge>)}
                          </div>
                        </div>
                         <Button asChild variant="outline">
                           <Link href={`/patients/${appt.patientId}`}>Vezi istoricul complet al pacientului</Link>
                         </Button>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                )
              })}
            </Accordion>
          ) : (
            <p className="text-muted-foreground text-center py-4">Nicio programare pentru astăzi.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
