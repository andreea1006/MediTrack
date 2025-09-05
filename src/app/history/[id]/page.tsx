
"use client";

import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Calendar, Clock, Stethoscope, FileText, Pill, HeartPulse, Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Appointment, Doctor, Service } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { getAppointmentById } from '@/lib/services/appointmentService';
import { getDoctorById } from '@/lib/services/doctorService';
import { getServicesByIds } from '@/lib/services/serviceService';

export default function AppointmentDetailsPage() {
    const { id } = useParams();
    const router = useRouter();
    const { user } = useAuth();
    const { toast } = useToast();

    const [appointment, setAppointment] = useState<Appointment | null>(null);
    const [doctor, setDoctor] = useState<Doctor | null>(null);
    const [appointmentServices, setAppointmentServices] = useState<Service[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchAppointmentDetails = async () => {
            if (!user || !id) return;
            setIsLoading(true);
            try {
                const apptData = await getAppointmentById(id as string);

                if (!apptData || (apptData.patientId !== user.id && user.role !== 'front-desk')) {
                    toast({ variant: "destructive", title: "Neautorizat", description: "Nu aveți acces la această programare." });
                    router.push('/history');
                    return;
                }
                
                setAppointment(apptData);

                const [docData, servicesData] = await Promise.all([
                    getDoctorById(apptData.doctorId),
                    getServicesByIds(apptData.serviceIds)
                ]);

                setDoctor(docData);
                setAppointmentServices(servicesData);

            } catch (error) {
                console.error("Error fetching appointment details: ", error);
                toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca detaliile programării." });
            } finally {
                setIsLoading(false);
            }
        };

        fetchAppointmentDetails();
    }, [id, user, router, toast]);

    if (isLoading) {
        return (
            <ProtectedRoute allowedRoles={['patient', 'doctor']}>
                <div className="flex justify-center items-center h-screen">
                    <Loader2 className="h-16 w-16 animate-spin" />
                </div>
            </ProtectedRoute>
        )
    }

    if (!appointment) {
        return (
            <ProtectedRoute allowedRoles={['patient', 'doctor']}>
                <div className="text-center">
                    <h1 className="text-2xl font-bold">Programare negăsită</h1>
                    <p className="text-muted-foreground">Programarea solicitată nu a putut fi găsită sau nu aveți acces la ea.</p>
                     <Button onClick={() => router.back()} className="mt-4">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Înapoi la istoric
                    </Button>
                </div>
            </ProtectedRoute>
        );
    }

    return (
        <ProtectedRoute allowedRoles={['patient', 'doctor']}>
            <div className="space-y-8">
                <div>
                     <Button variant="ghost" onClick={() => router.back()} className="mb-4">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Înapoi la istoric
                    </Button>
                    <h1 className="text-4xl font-bold">Detalii programare</h1>
                    <p className="text-muted-foreground">Sumarul vizitei dumneavoastră la {appointment.doctorName}.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-8">
                         {appointment.details ? (
                        <>
                        <Card>
                            <CardHeader><CardTitle className="flex items-center gap-2"><FileText /> Rezumat medical</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <h3 className="font-semibold text-lg">Diagnostic</h3>
                                    <p className="text-muted-foreground">{appointment.details.diagnosis}</p>
                                </div>
                                <div>
                                    <h3 className="font-semibold text-lg">Notele medicului</h3>
                                    <p className="text-muted-foreground whitespace-pre-wrap">{appointment.details.notes}</p>
                                </div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader><CardTitle className="flex items-center gap-2"><Pill /> Tratament recomandat</CardTitle></CardHeader>
                            <CardContent>
                                {appointment.details.medication?.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Medicament</TableHead>
                                            <TableHead>Dozaj</TableHead>
                                            <TableHead>Frecvență</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {appointment.details.medication.map((med, index) => (
                                            <TableRow key={index}>
                                                <TableCell className="font-medium">{med.name}</TableCell>
                                                <TableCell>{med.dosage}</TableCell>
                                                <TableCell>{med.frequency}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                                ) : (<p className="text-sm text-muted-foreground">Niciun medicament recomandat.</p>)}
                            </CardContent>
                        </Card>
                        {appointment.details.deviceReadings && appointment.details.deviceReadings.length > 0 && (
                         <Card>
                            <CardHeader><CardTitle className="flex items-center gap-2"><HeartPulse /> Măsurători aparate</CardTitle></CardHeader>
                            <CardContent>
                               <ul className="space-y-2 text-sm">
                                   {appointment.details.deviceReadings.map((reading, index) => (
                                    <li key={index} className="flex justify-between p-2 bg-muted/50 rounded-md">
                                       <span className="font-medium">{reading.device}:</span>
                                       <span className="font-mono">{reading.reading}</span>
                                    </li>
                                   ))}
                               </ul>
                            </CardContent>
                        </Card>
                        )}
                        </>
                         ) : (
                            <Card className="text-center py-12">
                                <CardContent>
                                    <FileText className="mx-auto h-12 w-12 text-muted-foreground" />
                                    <h3 className="mt-4 text-lg font-medium">Fără detalii medicale</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">Medicul nu a adăugat încă detalii pentru această consultație.</p>
                                </CardContent>
                            </Card>
                         )}
                    </div>
                    <div className="space-y-6">
                        <Card>
                             <CardHeader>
                                <CardTitle>Sumar programare</CardTitle>
                             </CardHeader>
                             <CardContent className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <Calendar className="w-5 h-5 text-primary" />
                                    <div>
                                        <p className="font-semibold">{new Date(appointment.date).toLocaleDateString('ro-RO', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                        <p className="text-sm text-muted-foreground">{new Date(appointment.date).toLocaleDateString('ro-RO', { weekday: 'long' })}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Clock className="w-5 h-5 text-primary" />
                                    <div>
                                        <p className="font-semibold">{appointment.time}</p>
                                        <p className="text-sm text-muted-foreground">Ora programării</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="w-5 h-5 text-primary pt-0.5"><Stethoscope /></div>
                                     <div>
                                        <p className="font-semibold mb-1">Servicii efectuate</p>
                                        <ul className="space-y-3 text-sm">
                                          {appointmentServices.map(s => (
                                              <li key={s.id}>
                                                  <span className="font-medium text-foreground">{s.name}</span>
                                                  <p className="text-muted-foreground text-xs">{s.description}</p>
                                              </li>
                                          ))}
                                        </ul>
                                    </div>
                                </div>
                             </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                               <CardTitle>Medic</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="font-semibold">{doctor?.name}</p>
                                <p className="text-sm text-muted-foreground">{doctor?.specialization}</p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </ProtectedRoute>
    )
}
