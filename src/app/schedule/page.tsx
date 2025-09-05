
"use client";

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { addDays, startOfWeek, format, subDays, isToday, isBefore, parseISO } from 'date-fns';
import { ro } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, User, BriefcaseMedical, PlusCircle, Trash2, Loader2, Lock, FileText } from 'lucide-react';
import type { Appointment, Service, User as PatientUser, Doctor, DoctorSchedule, AppointmentDetails } from '@/lib/types';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import Link from 'next/link';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { getDoctorByUserId, getPatientsForDoctor } from '@/lib/services/doctorService';
import { getServicesByDoctorId } from '@/lib/services/serviceService';
import { getAppointmentsByDoctorId, createAppointment, cancelAppointment, updateAppointment } from '@/lib/services/appointmentService';
import { getScheduleForDoctor } from '@/lib/services/scheduleService';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';

const timeSlots = Array.from({ length: (20 - 8) * 2 }, (_, i) => {
    const totalMinutes = 8 * 60 + i * 30;
    const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const minutes = String(totalMinutes % 60).padStart(2, '0');
    return `${hours}:${minutes}`;
});


const timeToMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
};

export default function SchedulePage() {
    const { user, loading: userLoading } = useAuth();
    const { toast } = useToast();

    // Data from Firestore
    const [doctorInfo, setDoctorInfo] = useState<Doctor | null>(null);
    const [localAppointments, setLocalAppointments] = useState<Appointment[]>([]);
    const [doctorServices, setDoctorServices] = useState<Service[]>([]);
    const [myPatients, setMyPatients] = useState<PatientUser[]>([]);
    const [doctorSchedule, setDoctorSchedule] = useState<DoctorSchedule['availability'] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    
    // Page state
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
    const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [newAppointmentSlot, setNewAppointmentSlot] = useState<{ day: Date, time: string } | null>(null);
    const [newAppointmentPatientId, setNewAppointmentPatientId] = useState<string>('');
    const [newAppointmentServices, setNewAppointmentServices] = useState<string[]>([]);
    const [isSavingDetails, setIsSavingDetails] = useState(false);

    // State for dynamic fields in details modal
    const [medications, setMedications] = useState<{ name: string; dosage: string; frequency: string }[]>([]);
    const [deviceReadings, setDeviceReadings] = useState<{ device: string; reading: string }[]>([]);
    const [diagnosis, setDiagnosis] = useState('');
    const [notes, setNotes] = useState('');
    
    const fetchData = async () => {
        if (!user || user.role !== 'doctor') {
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        try {
            const doctorData = await getDoctorByUserId(user.id);
            if (!doctorData) {
                toast({ variant: "destructive", title: "Eroare", description: "Profilul de medic nu a fost găsit." });
                setIsLoading(false);
                return;
            }
            setDoctorInfo(doctorData);

            const [services, appointments, patients, schedule] = await Promise.all([
                getServicesByDoctorId(doctorData.id),
                getAppointmentsByDoctorId(doctorData.id),
                getPatientsForDoctor(user.id),
                getScheduleForDoctor(doctorData.id)
            ]);
            
            setDoctorServices(services);
            setLocalAppointments(appointments);
            setMyPatients(patients);
            setDoctorSchedule(schedule);

        } catch (error) {
            console.error("Error fetching schedule data: ", error);
            const description = error instanceof Error ? error.message : "Datele programului nu au putut fi încărcate.";
            toast({ variant: "destructive", title: "Eroare", description });
        } finally {
            setIsLoading(false);
        }
    }
    
    useEffect(() => {
        if (!userLoading && user) {
            fetchData();
        }
    }, [user, userLoading]);

    // Effect to populate details form when modal opens
    useEffect(() => {
        if (isDetailsModalOpen && selectedAppointment) {
            setDiagnosis(selectedAppointment.details?.diagnosis || '');
            setNotes(selectedAppointment.details?.notes || '');
            setMedications(selectedAppointment.details?.medication?.length ? selectedAppointment.details.medication : [{ name: '', dosage: '', frequency: '' }]);
            setDeviceReadings(selectedAppointment.details?.deviceReadings?.length ? selectedAppointment.details.deviceReadings : [{ device: '', reading: '' }]);
        }
    }, [isDetailsModalOpen, selectedAppointment]);

    const startOfWeekDate = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(startOfWeekDate, i));

    const doctorActiveAppointments = useMemo(() => localAppointments.filter(a => a.status !== 'cancelled'), [localAppointments]);

    const getAppointmentDuration = useCallback((serviceIds: string[]) => {
        return doctorServices
            .filter(s => serviceIds.includes(s.id))
            .reduce((total, service) => total + service.duration, 0);
    }, [doctorServices]);
    
    const isSlotInWorkingHours = useCallback((day: Date, time: string, duration: number = 0) => {
        if (!doctorSchedule) return false; 

        const dayOfWeek = format(day, 'eeee').toLowerCase();
        const workingPeriods = doctorSchedule[dayOfWeek];
        if (!workingPeriods || workingPeriods.length === 0) return false;

        const slotStartMinutes = timeToMinutes(time);
        const slotEndMinutes = slotStartMinutes + duration;

        for (const period of workingPeriods) {
            const periodStartMinutes = timeToMinutes(period.start);
            const periodEndMinutes = timeToMinutes(period.end);
            if (slotStartMinutes >= periodStartMinutes && slotEndMinutes <= periodEndMinutes) {
                return true;
            }
        }
        return false;
    }, [doctorSchedule]);

    const handlePrevWeek = () => setCurrentDate(subDays(currentDate, 7));
    const handleNextWeek = () => setCurrentDate(addDays(currentDate, 7));
    const handleToday = () => setCurrentDate(new Date());

    const getAppointmentsForDay = (day: Date): Appointment[] => {
        const dayStr = format(day, 'yyyy-MM-dd');
        return doctorActiveAppointments.filter(a => a.date === dayStr);
    };
    
    const isSlotAvailable = useCallback((day: Date, time: string, duration: number, ignoreAppointmentId?: string) => {
        if (!doctorInfo || duration === 0 || !isSlotInWorkingHours(day, time, duration)) return false;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (isBefore(day, today)) {
            return false;
        }

        const dayStr = format(day, 'yyyy-MM-dd');
        const slotStartMinutes = timeToMinutes(time);
        const slotEndMinutes = slotStartMinutes + duration;

        const appointmentsForDay = doctorActiveAppointments.filter(a => a.date === dayStr && a.id !== ignoreAppointmentId);

        for(const appt of appointmentsForDay) {
            const apptStartMinutes = timeToMinutes(appt.time);
            const apptDuration = getAppointmentDuration(appt.serviceIds);
            const apptEndMinutes = apptStartMinutes + apptDuration;

            if (Math.max(slotStartMinutes, apptStartMinutes) < Math.min(slotEndMinutes, apptEndMinutes)) {
                return false;
            }
        }
        return true;
    }, [doctorActiveAppointments, doctorInfo, getAppointmentDuration, isSlotInWorkingHours]);

    const handleAppointmentClick = (appt: Appointment) => setSelectedAppointment(appt);

    const handleSlotClick = (day: Date, time: string) => {
        if (!isSlotAvailable(day, time, 30)) {
            const today = new Date();
            today.setHours(0,0,0,0);
            if(isBefore(day, today)) {
                 toast({ variant: "default", title: "Data trecută", description: "Nu puteți adăuga programări în trecut." })
            } else {
                 toast({ variant: "destructive", title: "Interval ocupat", description: "Acest interval orar se suprapune cu o altă programare sau este în afara programului." })
            }
            return;
        }
        setNewAppointmentSlot({ day, time });
        setIsNewAppointmentOpen(true);
    };
    
    const handleServiceToggle = (serviceId: string) => {
        setNewAppointmentServices(prev => 
            prev.includes(serviceId) ? prev.filter(id => id !== serviceId) : [...prev, serviceId]
        );
    };

    const handleSaveNewAppointment = async () => {
        if (!newAppointmentSlot || !newAppointmentPatientId || newAppointmentServices.length === 0 || !doctorInfo) {
            toast({ variant: "destructive", title: "Informații incomplete", description: "Vă rugăm selectați un pacient și cel puțin un serviciu." });
            return;
        }
        
        const patient = myPatients.find(u => u.id === newAppointmentPatientId);
        if (!patient) return;
        
        const newApptDuration = getAppointmentDuration(newAppointmentServices);
        if (!isSlotAvailable(newAppointmentSlot.day, newAppointmentSlot.time, newApptDuration)) {
            toast({ variant: "destructive", title: "Intervalul este ocupat", description: "Programarea nu poate fi salvată deoarece se suprapune cu o alta sau depășește programul de lucru." });
            return;
        }

        const newAppointmentData = {
            patientId: patient.id,
            patientName: patient.name,
            doctorId: doctorInfo.id,
            doctorName: doctorInfo.name,
            serviceIds: newAppointmentServices,
            date: format(newAppointmentSlot.day, 'yyyy-MM-dd'),
            time: newAppointmentSlot.time,
            status: 'scheduled' as const
        };

        try {
            await createAppointment(newAppointmentData);
            toast({ title: "Programare creată!", description: `Programarea pentru ${patient.name} a fost adăugată cu succes.` });
            fetchData(); // Refetch all data
        } catch (error) {
            console.error("Error creating appointment:", error);
            const description = error instanceof Error ? error.message : "Nu s-a putut crea programarea.";
            toast({ variant: "destructive", title: "Eroare", description });
        }
        
        // Reset form
        setIsNewAppointmentOpen(false);
        setNewAppointmentPatientId('');
        setNewAppointmentServices([]);
        setNewAppointmentSlot(null);
    };
    
    const handleCancelAppointment = async (appointmentId: string) => {
        try {
            await cancelAppointment(appointmentId);
            setLocalAppointments(prev => prev.map(appt => 
                appt.id === appointmentId ? { ...appt, status: 'cancelled' } : appt
            ));
            toast({ variant: "default", title: "Programare anulată", description: "Programarea a fost anulată cu succes." });
        } catch (error) {
            console.error("Error cancelling appointment:", error);
            const description = error instanceof Error ? error.message : "Programarea nu a putut fi anulată.";
            toast({ variant: "destructive", title: "Eroare", description });
        } finally {
            setSelectedAppointment(null);
        }
    }

    const handleSaveDetails = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!selectedAppointment) return;

        setIsSavingDetails(true);
        
        const details: AppointmentDetails = {
            diagnosis,
            notes,
            medication: medications.filter(m => m.name), // Filter out empty entries
            deviceReadings: deviceReadings.filter(r => r.device),
        };
        
        try {
            await updateAppointment(selectedAppointment.id, { details, status: 'completed' });
            toast({ title: "Detalii salvate", description: "Rezumatul consultației a fost salvat." });
            await fetchData();
            setIsDetailsModalOpen(false);
            setSelectedAppointment(null);
        } catch(error) {
            console.error("Error saving details:", error);
            toast({ variant: "destructive", title: "Eroare", description: "Detaliile nu au putut fi salvate." });
        } finally {
            setIsSavingDetails(false);
        }
    }
    
    // Handlers for dynamic fields
    const handleMedicationChange = (index: number, field: 'name' | 'dosage' | 'frequency', value: string) => {
        const newMeds = [...medications];
        newMeds[index][field] = value;
        setMedications(newMeds);
    };
    const addMedication = () => setMedications([...medications, { name: '', dosage: '', frequency: '' }]);
    const removeMedication = (index: number) => setMedications(medications.filter((_, i) => i !== index));

    const handleReadingChange = (index: number, field: 'device' | 'reading', value: string) => {
        const newReadings = [...deviceReadings];
        newReadings[index][field] = value;
        setDeviceReadings(newReadings);
    };
    const addReading = () => setDeviceReadings([...deviceReadings, { device: '', reading: '' }]);
    const removeReading = (index: number) => setDeviceReadings(deviceReadings.filter((_, i) => i !== index));


    if (isLoading || userLoading) {
        return (
             <ProtectedRoute allowedRoles={['doctor']}>
                 <div className="flex justify-center items-center h-screen">
                    <Loader2 className="h-16 w-16 animate-spin" />
                </div>
            </ProtectedRoute>
        )
    }

    const isAppointmentInPast = selectedAppointment ? isBefore(parseISO(selectedAppointment.date), new Date()) && !isToday(parseISO(selectedAppointment.date)) : false;

    return (
        <ProtectedRoute allowedRoles={['doctor']}>
            <div className="space-y-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-4xl font-bold">Programul dumneavoastră</h1>
                        <p className="text-muted-foreground">Vizualizați și gestionați programările. Dați click pe un interval gol pentru a adăuga o programare nouă.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" onClick={handlePrevWeek}><ChevronLeft className="h-4 w-4" /></Button>
                        <Button variant="outline" onClick={handleToday}>Astăzi</Button>
                        <Button variant="outline" onClick={handleNextWeek}><ChevronRight className="h-4 w-4" /></Button>
                    </div>
                </div>

                <Card className="overflow-hidden">
                    <CardHeader>
                        <CardTitle className="text-center text-xl">{format(startOfWeekDate, 'd MMMM', { locale: ro })} - {format(addDays(startOfWeekDate, 6), 'd MMMM yyyy', { locale: ro })}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                       <ScrollArea className="w-full whitespace-nowrap">
                            <div className="grid grid-cols-[auto_repeat(7,minmax(160px,1fr))] border-t">
                                {/* Time column */}
                                <div className="sticky left-0 bg-card z-10 border-r">
                                    <div className="h-14 border-b"></div>
                                    {timeSlots.map(time => (
                                        <div key={time} className="h-20 flex items-center justify-center -mt-px border-t">
                                            <span className="text-xs text-muted-foreground">{time}</span>
                                        </div>
                                    ))}
                                </div>

                                {/* Day columns */}
                                {weekDays.map(day => {
                                    const dayAppointments = getAppointmentsForDay(day);
                                    const today = new Date(); today.setHours(0,0,0,0);
                                    const isPast = isBefore(day, today);

                                    return (
                                    <div key={day.toString()} className={cn("border-l -ml-px relative", isPast && "bg-muted/30")}>
                                        <div className="h-14 flex flex-col items-center justify-center border-b sticky top-0 bg-card z-10">
                                            <span className="text-sm font-semibold capitalize text-muted-foreground">{format(day, 'eee', { locale: ro })}</span>
                                            <span className={cn("text-2xl font-bold", isToday(day) && "text-primary")}>{format(day, 'd')}</span>
                                        </div>
                                        <div className="relative">
                                            {/* Render Appointments */}
                                            {dayAppointments.map(appt => {
                                                const duration = getAppointmentDuration(appt.serviceIds);
                                                const slotHeightInRem = 5; // h-20
                                                const height = (duration / 30) * slotHeightInRem;
                                                const topOffsetInRem = ((timeToMinutes(appt.time) - timeToMinutes('08:00')) / 30) * slotHeightInRem;

                                                return (
                                                    <button 
                                                        key={appt.id}
                                                        onClick={() => handleAppointmentClick(appt)} 
                                                        className={cn("absolute w-[calc(100%+1px)] text-left p-2 z-20 rounded-lg text-xs leading-tight flex flex-col overflow-hidden bg-primary/90 text-primary-foreground hover:bg-primary shadow-md cursor-pointer transition-all duration-200 ease-in-out hover:shadow-xl hover:scale-[1.02]", appt.status === 'cancelled' && 'bg-destructive/80 hover:bg-destructive', appt.status === 'completed' && 'bg-green-600/90 hover:bg-green-600')}
                                                        style={{ top: `${topOffsetInRem}rem`, height: `${height}rem`, left: '-1px' }}
                                                    >
                                                        <p className="font-bold truncate">{appt.patientName}</p>
                                                        <div className="overflow-y-auto mt-1">
                                                            {doctorServices.filter(s => appt.serviceIds.includes(s.id)).map(s => (
                                                                <p key={s.id} className="truncate opacity-80">{s.name}</p>
                                                            ))}
                                                        </div>
                                                    </button>
                                                )
                                            })}

                                            {/* Render Time Slots for new appointments */}
                                            {timeSlots.map(time => {
                                                const isWorking = isSlotInWorkingHours(day, time);
                                                const isFree = isSlotAvailable(day, time, 30);
                                                return (
                                                <div key={`${day.toString()}-${time}`} className={cn("h-20 border-t -mt-px relative group", !isWorking && !isPast && "bg-muted/50")}>
                                                    {isFree && (
                                                        <button onClick={() => handleSlotClick(day, time)} className="w-full h-full text-center flex items-center justify-center text-muted-foreground hover:bg-muted/50 rounded-md transition-colors opacity-0 group-hover:opacity-100 z-10">
                                                            <PlusCircle className="h-5 w-5" />
                                                        </button>
                                                    )}
                                                    {(!isWorking || isPast) && !dayAppointments.some(appt => {
                                                        const apptStart = timeToMinutes(appt.time);
                                                        const apptEnd = apptStart + getAppointmentDuration(appt.serviceIds);
                                                        const slotStart = timeToMinutes(time);
                                                        return slotStart >= apptStart && slotStart < apptEnd;
                                                    }) && (
                                                         <div className="w-full h-full flex items-center justify-center">
                                                            <Lock className="h-3 w-3 text-muted-foreground/50" />
                                                        </div>
                                                    )}
                                                </div>
                                            )})}
                                        </div>
                                    </div>
                                )})}
                            </div>
                           <ScrollBar orientation="horizontal" />
                       </ScrollArea>
                    </CardContent>
                </Card>
            </div>
             {selectedAppointment && (
                <Dialog open={!!selectedAppointment && !isDetailsModalOpen} onOpenChange={(isOpen) => { if(!isOpen) setSelectedAppointment(null); }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Detalii Programare</DialogTitle>
                        <DialogDescription>
                            Programare pentru {selectedAppointment.patientName} pe {format(new Date(selectedAppointment.date), "PPP", { locale: ro })} la ora {selectedAppointment.time}.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="flex items-center gap-3">
                            <User className="w-5 h-5 text-primary" />
                            <div>
                                <p className="font-semibold">Pacient:</p>
                                <p className="text-muted-foreground">{selectedAppointment.patientName}</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <BriefcaseMedical className="w-5 h-5 text-primary pt-0.5" />
                            <div>
                                <p className="font-semibold mb-1">Servicii:</p>
                                <ul className="list-disc pl-5 text-muted-foreground">
                                    {doctorServices.filter(s => selectedAppointment.serviceIds.includes(s.id)).map(s => (
                                        <li key={s.id}>{s.name} ({s.duration} min)</li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                        {selectedAppointment.status === 'completed' && (
                             <Button className="w-full" onClick={() => setIsDetailsModalOpen(true)}>
                                <FileText className="mr-2 h-4 w-4" /> Vezi / Modifică rezumat
                            </Button>
                        )}
                    </div>
                     <DialogFooter className="pt-4">
                        <Button asChild variant="outline">
                            <Link href={`/patients/${selectedAppointment.patientId}`}>Vezi istoric</Link>
                        </Button>
                        {selectedAppointment.status !== 'completed' && (
                            <Button onClick={() => setIsDetailsModalOpen(true)}>
                                <FileText className="mr-2 h-4 w-4" /> Adaugă rezumat & finalizează
                            </Button>
                        )}
                         {!isAppointmentInPast && selectedAppointment.status === 'scheduled' && (
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="destructive">
                                        <Trash2 className="mr-2 h-4 w-4" /> Anulează programarea
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                    <AlertDialogTitle>Sunteți sigur?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Această acțiune nu poate fi anulată. Programarea va fi marcată ca fiind anulată.
                                    </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                    <AlertDialogCancel>Renunță</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleCancelAppointment(selectedAppointment.id)}>
                                        Da, anulează programarea
                                    </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        )}
                    </DialogFooter>
                </DialogContent>
                </Dialog>
            )}

            <Dialog open={isDetailsModalOpen} onOpenChange={(isOpen) => { if (!isOpen) setIsDetailsModalOpen(false); }}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Rezumat consultație</DialogTitle>
                        <DialogDescription>Adaugă detaliile medicale pentru programarea lui {selectedAppointment?.patientName}.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSaveDetails} className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-4">
                        <div>
                            <Label htmlFor="diagnosis" className="font-semibold">Diagnostic</Label>
                            <Input id="diagnosis" name="diagnosis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required/>
                        </div>
                        <div>
                            <Label htmlFor="notes" className="font-semibold">Note medicale</Label>
                            <Textarea id="notes" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={6} />
                        </div>
                        <div className="space-y-2 border p-3 rounded-md">
                            <div className="flex justify-between items-center">
                                <Label className="font-semibold">Rețetă</Label>
                                <Button type="button" size="sm" variant="ghost" onClick={addMedication}><PlusCircle className="h-4 w-4 mr-2"/>Adaugă</Button>
                            </div>
                            {medications.map((med, index) => (
                                <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
                                    <Input placeholder="Nume medicament" value={med.name} onChange={(e) => handleMedicationChange(index, 'name', e.target.value)} />
                                    <Input placeholder="Dozaj" value={med.dosage} onChange={(e) => handleMedicationChange(index, 'dosage', e.target.value)} />
                                    <Input placeholder="Frecvență" value={med.frequency} onChange={(e) => handleMedicationChange(index, 'frequency', e.target.value)} />
                                    <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => removeMedication(index)}><Trash2 className="h-4 w-4"/></Button>
                                </div>
                            ))}
                        </div>
                         <div className="space-y-2 border p-3 rounded-md">
                             <div className="flex justify-between items-center">
                                <Label className="font-semibold">Măsurători aparate</Label>
                                <Button type="button" size="sm" variant="ghost" onClick={addReading}><PlusCircle className="h-4 w-4 mr-2"/>Adaugă</Button>
                             </div>
                             {deviceReadings.map((reading, index) => (
                                <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                                    <Input placeholder="Nume aparat (ex: Tensiometru)" value={reading.device} onChange={(e) => handleReadingChange(index, 'device', e.target.value)}/>
                                    <Input placeholder="Valoare (ex: 120/80 mmHg)" value={reading.reading} onChange={(e) => handleReadingChange(index, 'reading', e.target.value)} />
                                    <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => removeReading(index)}><Trash2 className="h-4 w-4"/></Button>
                                </div>
                             ))}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsDetailsModalOpen(false)}>Anulează</Button>
                            <Button type="submit" disabled={isSavingDetails}>
                                {isSavingDetails && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                Salvează Rezumatul
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            
            <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
                 <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Adaugă programare nouă</DialogTitle>
                         {newAppointmentSlot && (
                        <DialogDescription>
                            Crearea unei programări pentru {format(newAppointmentSlot.day, "PPP", { locale: ro })} la ora {newAppointmentSlot.time}.
                        </DialogDescription>
                         )}
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="patient-name">Pacient</Label>
                             <Select onValueChange={setNewAppointmentPatientId} value={newAppointmentPatientId}>
                                <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="Selectează un pacient existent" />
                                </SelectTrigger>
                                <SelectContent>
                                    {myPatients.map((patient: PatientUser) => (
                                        <SelectItem key={patient.id} value={patient.id}>
                                            {patient.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="items-start gap-4">
                            <Label className="text-right pt-2">Servicii</Label>
                             <div className="col-span-3 space-y-2 mt-2 border rounded-md p-2 max-h-40 overflow-y-auto">
                                {doctorServices.map(service => (
                                    <div key={service.id} className="flex items-center space-x-2">
                                        <Checkbox 
                                            id={`service-${service.id}`} 
                                            onCheckedChange={() => handleServiceToggle(service.id)}
                                            checked={newAppointmentServices.includes(service.id)}
                                        />
                                        <label
                                            htmlFor={`service-${service.id}`}
                                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                        >
                                            {service.name} ({service.duration} min)
                                        </label>
                                    </div>
                                ))}
                                {doctorServices.length === 0 && <p className="text-sm text-muted-foreground text-center">Nu aveți servicii definite.</p>}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Anulează</Button>
                        </DialogClose>
                        <Button onClick={handleSaveNewAppointment}>Salvează programarea</Button>
                    </DialogFooter>
                 </DialogContent>
            </Dialog>
        </ProtectedRoute>
    );
}
