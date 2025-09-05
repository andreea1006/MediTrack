
"use client";

import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { FileText, Pill, HeartPulse, CheckCircle, XCircle, AlertCircle, Stethoscope, Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { User, Appointment, Service } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { getPatientById } from '@/lib/services/userService';
import { getAppointmentsByPatientId } from '@/lib/services/appointmentService';
import { getAllServices } from '@/lib/services/serviceService';

const getInitials = (name: string) => {
    if (!name) return "";
    const nameParts = name.split(" ");
    if (nameParts.length > 1) {
        return `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`;
    }
    return nameParts[0].substring(0, 2);
};


export default function PatientDetailPage() {
    const { id } = useParams();
    const { user, loading: userLoading } = useAuth();
    const { toast } = useToast();

    const [patient, setPatient] = useState<User | null>(null);
    const [patientAppointments, setPatientAppointments] = useState<Appointment[]>([]);
    const [allServices, setAllServices] = useState<Service[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!id || !user) return;
            // TODO: Add security rule check to ensure only the patient's doctor or front-desk can view
            setIsLoading(true);
            try {
                const patientData = await getPatientById(id as string);

                if (!patientData) {
                    toast({ variant: "destructive", title: "Negăsit", description: "Pacientul nu a fost găsit." });
                    return;
                }
                setPatient(patientData);

                const [appointmentsData, servicesData] = await Promise.all([
                    getAppointmentsByPatientId(id as string),
                    getAllServices()
                ]);

                const today = new Date();
                today.setHours(0, 0, 0, 0);

                const finalAppointments = appointmentsData
                    .map(a => {
                        const apptDate = new Date(a.date);
                        if (apptDate < today && a.status === 'scheduled') {
                            return { ...a, status: 'completed' as const };
                        }
                        return a;
                    })
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                setPatientAppointments(finalAppointments);
                setAllServices(servicesData);

            } catch (error) {
                console.error("Error fetching patient details:", error);
                toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca detaliile pacientului." });
            } finally {
                setIsLoading(false);
            }
        };

        if (!userLoading) {
            fetchData();
        }
    }, [id, toast, user, userLoading]);

    const getStatusInfo = (status: 'scheduled' | 'completed' | 'cancelled') => {
        switch (status) {
            case 'completed':
                return { icon: CheckCircle, label: 'Finalizată' };
            case 'cancelled':
                return { icon: XCircle, label: 'Anulată' };
            case 'scheduled':
            default:
                return { icon: AlertCircle, label: 'Programată' };
        }
    };
    
    if (isLoading || userLoading) {
        return (
            <ProtectedRoute allowedRoles={['doctor', 'front-desk']}>
                <div className="flex justify-center items-center h-screen">
                    <Loader2 className="h-16 w-16 animate-spin" />
                </div>
            </ProtectedRoute>
        );
    }

    if (!patient) {
        return (
            <ProtectedRoute allowedRoles={['doctor', 'front-desk']}>
                <div className="text-center">
                    <h1 className="text-2xl font-bold">Pacient negăsit</h1>
                    <p className="text-muted-foreground">Pacientul solicitat nu a putut fi găsit.</p>
                </div>
            </ProtectedRoute>
        );
    }
    
    return (
        <ProtectedRoute allowedRoles={['doctor', 'front-desk']}>
            <div className="space-y-8">
                <div className="flex items-center gap-4">
                    <Avatar className="h-20 w-20">
                        <AvatarFallback>{getInitials(patient.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                        <h1 className="text-4xl font-bold">{patient.name}</h1>
                        <p className="text-muted-foreground">{patient.email}</p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Istoric consultații</CardTitle>
                        <CardDescription>O evidență completă a tuturor programărilor pentru {patient.name}.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {patientAppointments.length > 0 ? (
                            <Accordion type="single" collapsible className="w-full">
                                {patientAppointments.map(appt => {
                                    const appointmentServices = allServices.filter(s => appt.serviceIds.includes(s.id));
                                    const StatusIcon = getStatusInfo(appt.status).icon;
                                    const statusLabel = getStatusInfo(appt.status).label;

                                    return (
                                     <AccordionItem value={`item-${appt.id}`} key={appt.id}>
                                        <AccordionTrigger>
                                            <div className="flex justify-between items-center w-full pr-4">
                                                <div className="text-left">
                                                    <p className="font-semibold">{new Date(appt.date).toLocaleDateString('ro-RO', { year: 'numeric', month: 'long', day: 'numeric' })} - {appt.time}</p>
                                                    <p className="text-sm text-muted-foreground">cu Dr. {appt.doctorName}</p>
                                                </div>
                                                 <Badge variant={
                                                    appt.status === 'completed' ? 'secondary' :
                                                    appt.status === 'cancelled' ? 'destructive' :
                                                    'default'
                                                } className="capitalize flex items-center gap-1.5 whitespace-nowrap">
                                                    <StatusIcon className="w-4 h-4" />
                                                    {statusLabel}
                                                </Badge>
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent>
                                            <div className="px-4 py-4 bg-muted/30 rounded-b-md space-y-6">
                                                <div className="space-y-2">
                                                    <h4 className="font-semibold flex items-center gap-2"><Stethoscope /> Servicii efectuate</h4>
                                                    <ul className="list-disc pl-5 text-sm text-muted-foreground">
                                                        {appointmentServices.map(s => <li key={s.id}>{s.name}</li>)}
                                                    </ul>
                                                </div>

                                                {appt.details ? (
                                                    <div className="space-y-6">
                                                        <Card>
                                                            <CardHeader className="py-3"><CardTitle className="flex items-center gap-2 text-lg"><FileText /> Rezumat medical</CardTitle></CardHeader>
                                                            <CardContent className="space-y-3 pt-4">
                                                                <div>
                                                                    <h3 className="font-semibold">Diagnostic</h3>
                                                                    <p className="text-muted-foreground text-sm">{appt.details.diagnosis}</p>
                                                                </div>
                                                                <div>
                                                                    <h3 className="font-semibold">Notele medicului</h3>
                                                                    <p className="text-muted-foreground whitespace-pre-wrap text-sm">{appt.details.notes}</p>
                                                                </div>
                                                            </CardContent>
                                                        </Card>
                                                        {appt.details.medication && appt.details.medication.length > 0 && (
                                                        <Card>
                                                            <CardHeader className="py-3"><CardTitle className="flex items-center gap-2 text-lg"><Pill /> Tratament</CardTitle></CardHeader>
                                                            <CardContent className="pt-4">
                                                                <Table>
                                                                    <TableHeader>
                                                                        <TableRow>
                                                                            <TableHead>Medicament</TableHead>
                                                                            <TableHead>Dozaj</TableHead>
                                                                            <TableHead>Frecvență</TableHead>
                                                                        </TableRow>
                                                                    </TableHeader>
                                                                    <TableBody>
                                                                        {appt.details.medication.map((med, index) => (
                                                                            <TableRow key={index}>
                                                                                <TableCell className="font-medium">{med.name}</TableCell>
                                                                                <TableCell>{med.dosage}</TableCell>
                                                                                <TableCell>{med.frequency}</TableCell>
                                                                            </TableRow>
                                                                        ))}
                                                                    </TableBody>
                                                                </Table>
                                                            </CardContent>
                                                        </Card>
                                                        )}
                                                        {appt.details.deviceReadings && appt.details.deviceReadings.length > 0 && (
                                                            <Card>
                                                                <CardHeader className="py-3"><CardTitle className="flex items-center gap-2 text-lg"><HeartPulse /> Măsurători</CardTitle></CardHeader>
                                                                <CardContent className="pt-4">
                                                                <ul className="space-y-2 text-sm">
                                                                    {appt.details.deviceReadings.map((reading, index) => (
                                                                        <li key={index} className="flex justify-between p-2 bg-muted/80 rounded-md">
                                                                        <span className="font-medium">{reading.device}:</span>
                                                                        <span className="font-mono">{reading.reading}</span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                                </CardContent>
                                                            </Card>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="text-center py-6 text-sm text-muted-foreground">
                                                        <FileText className="mx-auto h-8 w-8 mb-2" />
                                                        <p>Nu au fost adăugate detalii medicale pentru această consultație.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </AccordionContent>
                                     </AccordionItem>
                                    )
                                })
                            }</Accordion>
                        ) : (
                            <p className="text-muted-foreground text-center py-4">Acest pacient nu are istoric de programări.</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </ProtectedRoute>
    );
}
