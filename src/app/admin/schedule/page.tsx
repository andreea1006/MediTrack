
"use client";

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { addDays, startOfWeek, format, subDays, isToday, parseISO, isBefore } from 'date-fns';
import { ro } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, PlusCircle, Lock, Loader2, Trash2 } from 'lucide-react';
import type { Appointment, User, Service, Doctor, DoctorSchedule } from '@/lib/types';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { getAllDoctors } from '@/lib/services/doctorService';
import { getAllServices } from '@/lib/services/serviceService';
import { getAllAppointments, createAppointment, cancelAppointment } from '@/lib/services/appointmentService';
import { getPatients } from '@/lib/services/userService';
import { getAllSchedules } from '@/lib/services/scheduleService';

const timeSlots = Array.from({ length: (20 - 8) * 2 }, (_, i) => {
    const totalMinutes = 8 * 60 + i * 30;
    const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const minutes = String(totalMinutes % 60).padStart(2, '0');
    return `${hours}:${minutes}`;
});

export default function AdminSchedulePage() {
    const { toast } = useToast();
    const [currentDate, setCurrentDate] = useState(new Date());
    
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [allServices, setAllServices] = useState<Service[]>([]);
    const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [allSchedules, setAllSchedules] = useState<DoctorSchedule[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
    const [selectedSpecialization, setSelectedSpecialization] = useState<string>('all');
    const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');

    const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
    const [newAppointmentSlot, setNewAppointmentSlot] = useState<{ day: Date, time: string, doctorId: string } | null>(null);
    const [newAppPatientType, setNewAppPatientType] = useState<'existing' | 'new'>('existing');
    const [newAppSelectedPatientId, setNewAppSelectedPatientId] = useState('');
    const [newAppNewPatientName, setNewAppNewPatientName] = useState('');
    const [newAppNewPatientEmail, setNewAppNewPatientEmail] = useState('');
    const [newAppSelectedServices, setNewAppSelectedServices] = useState<string[]>([]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const [docs, services, appointments, users, schedules] = await Promise.all([
                getAllDoctors(),
                getAllServices(),
                getAllAppointments(),
                getPatients(),
                getAllSchedules()
            ]);
            setDoctors(docs);
            setAllServices(services);
            setAllAppointments(appointments);
            setAllUsers(users);
            setAllSchedules(schedules);
        } catch (error) {
            console.error("Error fetching data: ", error);
            toast({ variant: "destructive", title: "Eroare", description: "Datele calendarului nu au putut fi încărcate." });
        }
        setIsLoading(false);
    };

    useEffect(() => {
        fetchData();
    }, []);

    const startOfWeekDate = startOfWeek(currentDate, { weekStartsOn: 1 });

    const availableSpecializations = useMemo(() => {
        const specializations = doctors.map(doctor => doctor.specialization);
        return [...new Set(specializations)];
    }, [doctors]);
    
    const filteredDoctors = useMemo(() => {
        if (selectedSpecialization === 'all') return doctors;
        return doctors.filter(d => d.specialization === selectedSpecialization);
    }, [selectedSpecialization, doctors]);

    const doctorServices = useMemo(() => {
        if (!newAppointmentSlot) return [];
        return allServices.filter(s => s.doctorId === newAppointmentSlot.doctorId);
    }, [newAppointmentSlot, allServices]);
    
    const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(startOfWeekDate, i));

    const activeAppointments = useMemo(() => allAppointments.filter(a => a.status !== 'cancelled'), [allAppointments]);

    const handlePrevWeek = () => setCurrentDate(subDays(currentDate, 7));
    const handleNextWeek = () => setCurrentDate(addDays(currentDate, 7));
    const handleToday = () => setCurrentDate(new Date());

    const getAppointmentDuration = (serviceIds: string[]) => {
        return allServices
            .filter(s => serviceIds.includes(s.id))
            .reduce((total, service) => total + service.duration, 0);
    };
    
    const timeToMinutes = (time: string) => {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
    };

    const getAppointmentsForDayAndDoctor = (day: Date, doctorId: string): Appointment[] => {
        const dayStr = format(day, 'yyyy-MM-dd');
        return activeAppointments.filter(a => a.date === dayStr && a.doctorId === doctorId);
    };

    const isSlotInWorkingHours = useCallback((day: Date, time: string, doctorId: string, duration: number = 0) => {
        const schedule = allSchedules.find(s => s.doctorId === doctorId);
        if (!schedule) return false; // Default to not available if no schedule is set

        const dayOfWeek = format(day, 'eeee').toLowerCase();
        const workingPeriods = schedule.availability[dayOfWeek];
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
    }, [allSchedules]);

    const isSlotAvailable = useCallback((day: Date, time: string, doctorId: string, duration: number, ignoreAppointmentId?: string) => {
        if (!isSlotInWorkingHours(day, time, doctorId, duration)) return false;

        const dayStr = format(day, 'yyyy-MM-dd');
        const slotStartMinutes = timeToMinutes(time);
        const slotEndMinutes = slotStartMinutes + duration;

        const appointmentsForDay = activeAppointments.filter(a => a.date === dayStr && a.doctorId === doctorId && a.id !== ignoreAppointmentId);

        for(const appt of appointmentsForDay) {
            const apptStartMinutes = timeToMinutes(appt.time);
            const apptDuration = getAppointmentDuration(appt.serviceIds);
            const apptEndMinutes = apptStartMinutes + apptDuration;

            if (Math.max(slotStartMinutes, apptStartMinutes) < Math.min(slotEndMinutes, apptEndMinutes)) {
                return false;
            }
        }
        return true;
    }, [activeAppointments, allServices, isSlotInWorkingHours, getAppointmentDuration]);
    
    const handleAppointmentClick = (appt: Appointment) => setSelectedAppointment(appt);

    const handleSlotClick = (day: Date, time: string, doctorId: string) => {
        if (!isSlotAvailable(day, time, doctorId, 30)) {
            toast({ variant: "destructive", title: "Interval ocupat", description: "Acest interval se suprapune cu o altă programare." });
            return;
        }
        setNewAppointmentSlot({ day, time, doctorId });
        setIsNewAppointmentOpen(true);
    };

    const resetNewAppointmentForm = () => {
        setIsNewAppointmentOpen(false);
        setNewAppointmentSlot(null);
        setNewAppPatientType('existing');
        setNewAppSelectedPatientId('');
        setNewAppNewPatientName('');
        setNewAppNewPatientEmail('');
        setNewAppSelectedServices([]);
    };

    const handleSaveNewAppointment = async () => {
        if (!newAppointmentSlot || newAppSelectedServices.length === 0) {
            toast({ variant: "destructive", title: "Informații incomplete", description: "Vă rugăm selectați cel puțin un serviciu." });
            return;
        }
        
        const isExistingPatient = newAppPatientType === 'existing';
        if ((isExistingPatient && !newAppSelectedPatientId) || (!isExistingPatient && (!newAppNewPatientName || !newAppNewPatientEmail))) {
            toast({ variant: "destructive", title: "Lipsă pacient", description: "Vă rugăm selectați un pacient sau introduceți datele pentru un pacient nou." });
            return;
        }

        let patientId: string = "";
        let patientName: string;
        let patientEmail: string = "";

        try {
            if (isExistingPatient) {
                const patient = allUsers.find(u => u.id === newAppSelectedPatientId)!;
                patientId = patient.id;
                patientName = patient.name;
                patientEmail = patient.email;
            } else {
                patientName = newAppNewPatientName;
                patientEmail = newAppNewPatientEmail.toLowerCase();
            }
            
            const doctor = doctors.find(d => d.id === newAppointmentSlot.doctorId)!;
            const newApptDuration = getAppointmentDuration(newAppSelectedServices);

            if (!isSlotAvailable(newAppointmentSlot.day, newAppointmentSlot.time, newAppointmentSlot.doctorId, newApptDuration)) {
                toast({ variant: "destructive", title: "Conflict de programări", description: "Intervalul orar selectat nu mai este disponibil. Vă rugăm alegeți alt interval." });
                return;
            }

            const newAppointmentData = {
                patientId: patientId, // Can be empty string for new patient
                patientName: patientName,
                patientEmail: patientEmail, // Used to link account later
                doctorId: doctor.id,
                doctorName: doctor.name,
                serviceIds: newAppSelectedServices,
                date: format(newAppointmentSlot.day, 'yyyy-MM-dd'),
                time: newAppointmentSlot.time,
                status: 'scheduled' as const
            };

            await createAppointment(newAppointmentData);
            
            toast({ title: "Programare creată!", description: `Programarea pentru ${patientName} la ${doctor.name} a fost adăugată.` });
            fetchData();
            resetNewAppointmentForm();
        } catch (error) {
             toast({ variant: "destructive", title: "Eroare", description: "Nu s-a putut salva programarea." });
        }
    };
    
    const handleCancelAppointment = async (appointmentId: string) => {
        try {
            await cancelAppointment(appointmentId);
            fetchData(); // Refetch data to update the view
            toast({ title: "Programare anulată", description: "Programarea a fost anulată cu succes." });
        } catch (error) {
            toast({ variant: "destructive", title: "Eroare", description: "Programarea nu a putut fi anulată." });
        } finally {
            setSelectedAppointment(null);
        }
    };

    const isAppointmentInPast = selectedAppointment ? isBefore(parseISO(selectedAppointment.date), new Date()) && !isToday(parseISO(selectedAppointment.date)) : false;

    return (
        <ProtectedRoute allowedRoles={['front-desk']}>
             {isLoading ? (
                <div className="flex justify-center items-center h-screen">
                    <Loader2 className="h-16 w-16 animate-spin" />
                </div>
             ) : (
            <div className="space-y-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-4xl font-bold">Calendar Global</h1>
                        <p className="text-muted-foreground">Selectați o specializare și un medic pentru a vedea și gestiona programul.</p>
                    </div>
                     <div className="flex items-center gap-2">
                        <Button variant="outline" onClick={handlePrevWeek}><ChevronLeft className="h-4 w-4" /></Button>
                        <Button variant="outline" onClick={handleToday}>Astăzi</Button>
                        <Button variant="outline" onClick={handleNextWeek}><ChevronRight className="h-4 w-4" /></Button>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                    <Select onValueChange={(val) => { setSelectedSpecialization(val); setSelectedDoctorId(''); }} value={selectedSpecialization}>
                        <SelectTrigger className="w-full sm:w-[280px]">
                            <SelectValue placeholder="Alege o specializare" />
                        </SelectTrigger>
                        <SelectContent>
                             <SelectItem value="all">Toate Specializările</SelectItem>
                            {availableSpecializations.map(spec => (
                                <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                     <Select onValueChange={setSelectedDoctorId} value={selectedDoctorId} disabled={!filteredDoctors.length}>
                        <SelectTrigger className="w-full sm:w-[280px]">
                            <SelectValue placeholder="Alege un medic" />
                        </SelectTrigger>
                        <SelectContent>
                            {filteredDoctors.map(doc => (
                                <SelectItem key={doc.id} value={doc.id}>{doc.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>


                {selectedDoctorId ? (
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
                                    const dayAppointments = getAppointmentsForDayAndDoctor(day, selectedDoctorId);
                                    return (
                                    <div key={day.toString()} className="border-l -ml-px relative">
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
                                                const appointmentServices = allServices.filter(s => appt.serviceIds.includes(s.id));
        
                                                return (
                                                    <button 
                                                        key={appt.id}
                                                        onClick={() => handleAppointmentClick(appt)} 
                                                        className={cn(
                                                            "absolute w-[calc(100%+1px)] text-left p-1 z-30 rounded-md text-xs leading-tight flex flex-col overflow-hidden cursor-pointer transition-all duration-200 ease-in-out shadow-sm bg-primary/90 text-primary-foreground hover:bg-primary",
                                                            appt.status === 'cancelled' && 'bg-destructive/80 hover:bg-destructive'
                                                        )}
                                                        style={{ top: `${topOffsetInRem}rem`, height: `${height}rem`, left: '-1px' }}
                                                    >
                                                        <p className="font-bold truncate">{appt.patientName}</p>
                                                        <div className="overflow-y-auto mt-1">
                                                          {appointmentServices.map(s => (
                                                              <p key={s.id} className="truncate opacity-90">{s.name}</p>
                                                          ))}
                                                        </div>
                                                    </button>
                                                )
                                            })}
                                            {/* Clickable Slots & Blocked Slots */}
                                            {timeSlots.map(time => {
                                                 const isWorking = isSlotInWorkingHours(day, time, selectedDoctorId, 30);
                                                 const isFree = isSlotAvailable(day, time, selectedDoctorId, 30);
                                                return (
                                                <div key={`${day.toString()}-${time}`} className={cn("h-20 border-t -mt-px relative group", !isWorking && "bg-muted/50")}>
                                                    {isFree && (
                                                    <button onClick={() => handleSlotClick(day, time, selectedDoctorId)} className="w-full h-full text-center flex items-center justify-center text-muted-foreground hover:bg-muted/50 rounded-md transition-colors opacity-0 group-hover:opacity-100 z-20">
                                                        <PlusCircle className="h-5 w-5" />
                                                    </button>
                                                    )}
                                                     {!isWorking && (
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
                ) : (
                    <Card className="flex items-center justify-center h-96">
                        <CardContent className="text-center">
                            <p className="text-muted-foreground">Vă rugăm să selectați un medic pentru a vedea programul.</p>
                        </CardContent>
                    </Card>
                )}
            </div>
            )}
             {selectedAppointment && (
                <Dialog open={!!selectedAppointment} onOpenChange={(isOpen) => !isOpen && setSelectedAppointment(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Detalii Programare</DialogTitle>
                            <DialogDescription>
                                Programare pentru {selectedAppointment.patientName} la {selectedAppointment.doctorName}.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4 text-sm">
                           <p><strong>Data:</strong> {format(new Date(selectedAppointment.date), "PPP", { locale: ro })}</p>
                           <p><strong>Ora:</strong> {selectedAppointment.time}</p>
                           <p><strong>Pacient:</strong> {selectedAppointment.patientName}</p>
                           <p><strong>Medic:</strong> {selectedAppointment.doctorName}</p>
                           <div>
                               <p className="font-semibold mb-1">Servicii:</p>
                                <ul className="list-disc pl-5 text-muted-foreground">
                                    {allServices.filter(s => selectedAppointment.serviceIds.includes(s.id)).map(s => (
                                        <li key={s.id}>{s.name} ({s.duration} min)</li>
                                    ))}
                                </ul>
                           </div>
                           {!isAppointmentInPast && selectedAppointment.status === 'scheduled' && (
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="destructive" className="w-full mt-4">
                                            <Trash2 className="mr-2 h-4 w-4" /> Anulează programarea
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                        <AlertDialogTitle>Sunteți sigur?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Această acțiune va anula programarea. Pacientul va fi notificat.
                                        </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                        <AlertDialogCancel>Renunță</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleCancelAppointment(selectedAppointment.id)}>
                                            Da, anulează
                                        </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                           )}
                        </div>
                    </DialogContent>
                </Dialog>
            )}

            <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
                 <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle>Adaugă programare nouă</DialogTitle>
                         {newAppointmentSlot && (
                        <DialogDescription>
                            La Dr. {doctors.find(d => d.id === newAppointmentSlot.doctorId)?.name} pe {format(newAppointmentSlot.day, "PPP", { locale: ro })} la ora {newAppointmentSlot.time}.
                        </DialogDescription>
                         )}
                    </DialogHeader>
                    <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
                        <Select onValueChange={(v) => setNewAppPatientType(v as any)} value={newAppPatientType}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="existing">Pacient existent</SelectItem>
                                <SelectItem value="new">Pacient nou</SelectItem>
                            </SelectContent>
                        </Select>

                        {newAppPatientType === 'existing' ? (
                            <div className="space-y-2">
                                <Label>Nume Pacient *</Label>
                                <Select onValueChange={setNewAppSelectedPatientId} value={newAppSelectedPatientId}>
                                    <SelectTrigger><SelectValue placeholder="Selectează un pacient..." /></SelectTrigger>
                                    <SelectContent>
                                        {allUsers.filter(u => u.role === 'patient').map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        ) : (
                           <Card className="p-4 bg-muted/50">
                            <h4 className="text-lg font-semibold mb-4">Detalii Pacient Nou</h4>
                            <div className="grid grid-cols-2 gap-4">
                               <div className="space-y-2">
                                 <Label htmlFor="new-patient-name">Nume complet *</Label>
                                 <Input id="new-patient-name" value={newAppNewPatientName} onChange={(e) => setNewAppNewPatientName(e.target.value)} placeholder="ex: Ion Popescu"/>
                               </div>
                                <div className="space-y-2">
                                 <Label htmlFor="new-patient-email">Email *</Label>
                                 <Input id="new-patient-email" type="email" value={newAppNewPatientEmail} onChange={(e) => setNewAppNewPatientEmail(e.target.value)} placeholder="ex: ion.popescu@email.com"/>
                               </div>
                            </div>
                           </Card>
                        )}
                        
                        <div className="space-y-2">
                            <Label>Servicii *</Label>
                            <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 border rounded-md">
                                {doctorServices.map(service => (
                                    <div key={service.id} className="flex items-center space-x-2">
                                        <Checkbox 
                                            id={`service-admin-${service.id}`} 
                                            onCheckedChange={() => {
                                                setNewAppSelectedServices(prev => 
                                                    prev.includes(service.id) ? prev.filter(id => id !== service.id) : [...prev, service.id]
                                                );
                                            }}
                                            checked={newAppSelectedServices.includes(service.id)}
                                        />
                                        <label htmlFor={`service-admin-${service.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">{service.name}</label>
                                    </div>
                                ))}
                                {doctorServices.length === 0 && <p className="text-sm text-muted-foreground col-span-2 text-center">Acest medic nu are servicii definite.</p>}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={resetNewAppointmentForm}>Anulează</Button>
                        <Button onClick={handleSaveNewAppointment}>Salvează programarea</Button>
                    </DialogFooter>
                 </DialogContent>
            </Dialog>
        </ProtectedRoute>
    );
}
