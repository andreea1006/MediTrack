
"use client";

import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useMemo, useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { History, Calendar, Clock, Stethoscope, CheckCircle, XCircle, AlertCircle, ChevronRight, Trash2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import type { Appointment, Service, Doctor } from '@/lib/types';
import { getAppointmentsByPatientId, cancelAppointment } from '@/lib/services/appointmentService';
import { getAllServices } from '@/lib/services/serviceService';
import { getAllDoctors } from '@/lib/services/doctorService';

export default function HistoryPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [services, setServices] = useState<Service[]>([]);
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchHistory = async () => {
        if (!user) return;
        setIsLoading(true);
        try {
            const [appointmentsData, servicesData, doctorsData] = await Promise.all([
                getAppointmentsByPatientId(user.id),
                getAllServices(),
                getAllDoctors()
            ]);
            
            setAppointments(appointmentsData);
            setServices(servicesData);
            setDoctors(doctorsData);

        } catch (error) {
            console.error("Error fetching history: ", error);
            toast({ variant: "destructive", title: "Eroare", description: "Istoricul nu a putut fi încărcat." });
        }
        setIsLoading(false);
    };

    useEffect(() => {
        if(user) fetchHistory();
    }, [user]);

    const patientAppointments = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        return appointments
            .map(a => {
                const apptDate = new Date(a.date);
                // Automatically mark past scheduled appointments as completed for display purposes
                if (apptDate < today && a.status === 'scheduled') {
                    return { ...a, status: 'completed' as const };
                }
                return a;
            })
            .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [appointments]);

    const getStatusInfo = (status: 'scheduled' | 'completed' | 'cancelled') => {
        switch (status) {
            case 'completed':
                return { icon: CheckCircle, color: 'text-green-500', label: 'Finalizată' };
            case 'cancelled':
                return { icon: XCircle, color: 'text-red-500', label: 'Anulată' };
            case 'scheduled':
            default:
                return { icon: AlertCircle, color: 'text-blue-500', label: 'Programată' };
        }
    };
    
    const handleCancelAppointment = async (appointmentId: string) => {
        try {
            await cancelAppointment(appointmentId);
            setAppointments(prev => prev.map(appt => 
                appt.id === appointmentId ? { ...appt, status: 'cancelled' } : appt
            ));
            toast({
                title: "Programare anulată",
                description: "Programarea a fost anulată cu succes.",
            });
        } catch (error) {
             console.error("Error cancelling appointment: ", error);
             toast({ variant: "destructive", title: "Eroare", description: "Programarea nu a putut fi anulată." });
        }
    }

    if (isLoading) {
        return (
             <ProtectedRoute allowedRoles={['patient', 'doctor']}>
                 <div className="flex justify-center items-center h-screen">
                    <Loader2 className="h-16 w-16 animate-spin" />
                </div>
            </ProtectedRoute>
        )
    }

    return (
        <ProtectedRoute allowedRoles={['patient', 'doctor']}>
            <div className="space-y-8">
                <div>
                    <h1 className="text-4xl font-bold flex items-center gap-3"><History className="w-10 h-10" /> Istoric programări</h1>
                    <p className="text-muted-foreground">O evidență completă a tuturor programărilor dumneavoastră.</p>
                </div>

                <div className="space-y-6">
                    {patientAppointments.length > 0 ? (
                        patientAppointments.map(appt => {
                            const appointmentServices = services.filter(s => appt.serviceIds.includes(s.id));
                            const doctor = doctors.find(d => d.id === appt.doctorId);
                            const totalCost = appointmentServices.reduce((sum, service) => sum + service.price, 0);
                            const StatusIcon = getStatusInfo(appt.status).icon;
                            const statusLabel = getStatusInfo(appt.status).label;
                            const isFutureAppointment = new Date(appt.date) >= new Date() && appt.status === 'scheduled';

                            return (
                            <Card key={appt.id} className="overflow-hidden">
                                <CardHeader className="flex flex-row items-start sm:items-center justify-between bg-muted/50 p-4 gap-2">
                                    <div className="flex-1">
                                        <CardTitle className="text-xl">Programare la {appt.doctorName}</CardTitle>
                                        <CardDescription>{doctor?.specialization}</CardDescription>
                                    </div>
                                    <div className="flex items-center gap-2">
                                     <Badge variant={
                                        appt.status === 'completed' ? 'secondary' :
                                        appt.status === 'cancelled' ? 'destructive' :
                                        'default'
                                    } className="capitalize flex items-center gap-1.5 whitespace-nowrap">
                                        <StatusIcon className="w-4 h-4" />
                                        {statusLabel}
                                    </Badge>
                                      {isFutureAppointment && (
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                 <Button variant="destructive" size="icon" className="h-7 w-7">
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                <AlertDialogTitle>Sunteți sigur că doriți să anulați?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Această acțiune este ireversibilă. Programarea va fi anulată definitiv.
                                                </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                <AlertDialogCancel>Renunță</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleCancelAppointment(appt.id)}>Da, anulează</AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                       )}
                                    </div>
                                </CardHeader>
                                <Link href={`/history/${appt.id}`} className="block hover:bg-muted/30 transition-colors">
                                    <CardContent className="p-4 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                                        <div className="space-y-4">
                                            <div className="flex items-center gap-3">
                                                <Calendar className="w-5 h-5 text-primary" />
                                                <div>
                                                    <p className="font-semibold">{new Date(appt.date).toLocaleDateString('ro-RO', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                                    <p className="text-sm text-muted-foreground">{new Date(appt.date).toLocaleDateString('ro-RO', { weekday: 'long' })}</p>
                                                </div>
                                            </div>
                                             <div className="flex items-center gap-3">
                                                <Clock className="w-5 h-5 text-primary" />
                                                <div>
                                                    <p className="font-semibold">{appt.time}</p>
                                                    <p className="text-sm text-muted-foreground">Ora programării</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="md:col-span-2 space-y-3">
                                            <div className="flex items-center gap-3">
                                                <Stethoscope className="w-5 h-5 text-primary"/>
                                                <h4 className="font-semibold">Servicii</h4>
                                            </div>
                                            <ul className="space-y-1 list-inside text-muted-foreground">
                                              {appointmentServices.map(s => (
                                                  <li key={s.id} className="flex justify-between">
                                                      <span>- {s.name}</span>
                                                      <span>{s.price} RON</span>
                                                  </li>
                                              ))}
                                            </ul>
                                            <div className="border-t pt-2 mt-2 font-bold flex justify-between">
                                                <span>Total:</span>
                                                <span>{totalCost} RON</span>
                                            </div>
                                        </div>
                                    </CardContent>
                                     <div className="bg-muted/20 px-6 py-2 text-xs text-muted-foreground flex items-center justify-end">
                                        Vezi detalii <ChevronRight className="w-4 h-4 ml-1" />
                                    </div>
                                </Link>
                            </Card>
                        )})
                    ) : (
                        <Card className="text-center py-12">
                           <CardContent>
                             <History className="mx-auto h-12 w-12 text-muted-foreground" />
                             <h3 className="mt-4 text-lg font-medium">Nu aveți nicio programare în istoric.</h3>
                             <p className="mt-1 text-sm text-muted-foreground">Când veți face o programare, o veți vedea aici.</p>
                           </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </ProtectedRoute>
    );
}
