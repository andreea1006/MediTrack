
"use client";

import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import type { Doctor, Service, Appointment, DoctorSchedule } from '@/lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { useState, useMemo, useCallback, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { getAllDoctors } from '@/lib/services/doctorService';
import { getAllServices, getServicesByDoctorId } from '@/lib/services/serviceService';
import { getAllAppointments, createAppointment } from '@/lib/services/appointmentService';
import { getAllSchedules } from '@/lib/services/scheduleService';
import { format } from 'date-fns';


const timeToMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
};

const minutesToTime = (minutes: number) => {
    const h = Math.floor(minutes / 60).toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
}

function BookingForm() {
    const { user, loading: userLoading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();

    // Firestore data
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [allServices, setAllServices] = useState<Service[]>([]);
    const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
    const [doctorSchedules, setDoctorSchedules] = useState<DoctorSchedule[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Form state
    const [selectedDoctorId, setSelectedDoctorId] = useState<string | undefined>(searchParams.get('doctorId') ?? undefined);
    const [selectedServices, setSelectedServices] = useState<string[]>([]);
    const [selectedDate, setSelectedDate] = useState<Date | undefined>();
    const [selectedTime, setSelectedTime] = useState<string | undefined>();
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const [doctorsSnap, servicesSnap, appointmentsSnap, schedulesSnap] = await Promise.all([
                    getAllDoctors(),
                    getAllServices(),
                    getAllAppointments(),
                    getAllSchedules()
                ]);
                setDoctors(doctorsSnap);
                setAllServices(servicesSnap);
                setAllAppointments(appointmentsSnap);
                setDoctorSchedules(schedulesSnap);

            } catch (error) {
                console.error("Error fetching booking data: ", error);
                toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca datele necesare programării." });
            }
            setIsLoading(false);
        };
        fetchData();
    }, [toast]);
    
    const selectableDoctors = useMemo(() => {
        if (!user) return [];
        // A doctor cannot book an appointment with themselves
        return doctors.filter(d => d.userId !== user.id);
    }, [doctors, user]);

    const selectedDoctor = useMemo(() => doctors.find(d => d.id === selectedDoctorId), [selectedDoctorId, doctors]);
    const doctorServices = useMemo(() => allServices.filter(s => s.doctorId === selectedDoctorId), [selectedDoctorId, allServices]);
    
    const getAppointmentDuration = useCallback((serviceIds: string[]) => {
        return allServices
            .filter(s => serviceIds.includes(s.id))
            .reduce((total, service) => total + service.duration, 0);
    }, [allServices]);

    const totalDuration = useMemo(() => {
        return getAppointmentDuration(selectedServices);
    }, [selectedServices, getAppointmentDuration]);

    const handleServiceToggle = (serviceId: string) => {
        setSelectedServices(prev => 
            prev.includes(serviceId) ? prev.filter(id => id !== serviceId) : [...prev, serviceId]
        );
        setSelectedTime(undefined); // Reset time when services change
    };

    const isSlotAvailable = useCallback((slotStartTime: number, date: Date, doctorId: string, duration: number) => {
        if (duration === 0) return false;
        const slotEndTime = slotStartTime + duration;
        const dateStr = date.toISOString().split('T')[0];
        
        const existingAppointments = allAppointments.filter(a => a.doctorId === doctorId && a.date === dateStr && a.status !== 'cancelled');

        for (const appt of existingAppointments) {
            const apptDuration = getAppointmentDuration(appt.serviceIds);
            const apptStartTime = timeToMinutes(appt.time);
            const apptEndTime = apptStartTime + apptDuration;

            if (Math.max(slotStartTime, apptStartTime) < Math.min(slotEndTime, apptEndTime)) {
                return false; 
            }
        }
        return true;
    }, [allAppointments, getAppointmentDuration]);

    const timeSlots = useMemo(() => {
        if (!selectedDoctorId || !selectedDate || totalDuration === 0) return [];

        const dayOfWeek = selectedDate.toLocaleString('en-US', { weekday: 'long' }).toLowerCase();
        const schedule = doctorSchedules.find(s => s.doctorId === selectedDoctorId);
        if (!schedule || !schedule.availability[dayOfWeek]) return [];
        
        const slots: string[] = [];
        schedule.availability[dayOfWeek]?.forEach(period => {
            const startMinutes = timeToMinutes(period.start);
            const endMinutes = timeToMinutes(period.end);

            for (let i = startMinutes; i <= endMinutes - totalDuration; i += 30) { 
                if (isSlotAvailable(i, selectedDate, selectedDoctorId, totalDuration)) {
                     slots.push(minutesToTime(i));
                }
            }
        });
        
        return [...new Set(slots)];

    }, [selectedDoctorId, selectedDate, totalDuration, isSlotAvailable, doctorSchedules]);

    const totalPrice = useMemo(() => {
        return selectedServices.reduce((total, serviceId) => {
            const service = doctorServices.find(s => s.id === serviceId);
            return total + (service?.price || 0);
        }, 0);
    }, [selectedServices, doctorServices]);

    const handleSubmit = async () => {
        if (!user || !selectedDoctor || !selectedDate || !selectedTime || selectedServices.length === 0) {
            toast({ variant: "destructive", title: "Informații lipsă", description: "Te rog completează toate câmpurile pentru a face o programare." });
            return;
        }

        setIsSubmitting(true);

        const newAppointmentData = {
            patientId: user.id,
            patientName: user.name,
            doctorId: selectedDoctor.id,
            doctorName: selectedDoctor.name,
            serviceIds: selectedServices,
            date: selectedDate.toISOString().split('T')[0],
            time: selectedTime,
            status: 'scheduled' as const
        };

        try {
            await createAppointment(newAppointmentData);
            toast({ title: "Programare confirmată!", description: `Programarea ta cu ${selectedDoctor.name} este confirmată.` });
            router.push('/dashboard');
        } catch (error) {
            console.error("Error creating appointment:", error);
            toast({ variant: "destructive", title: "Eroare la programare", description: "Nu s-a putut salva programarea. Vă rugăm încercați din nou." });
        } finally {
            setIsSubmitting(false);
        }
    }
    
    if(isLoading || userLoading) {
        return (
             <div className="flex items-center justify-center h-screen">
                <Loader2 className="h-16 w-16 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <ProtectedRoute allowedRoles={['patient', 'doctor']}>
            <div className="space-y-8">
                 <div>
                    <h1 className="text-4xl font-bold">Programează o consultație</h1>
                    <p className="text-muted-foreground">Selectează un medic, serviciile dorite și o oră potrivită pentru tine.</p>
                </div>
                <Card>
                    <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Left Side: Selections */}
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-semibold mb-2">1. Selectează un medic</h3>
                                <Select onValueChange={(val) => {setSelectedDoctorId(val); setSelectedServices([]); setSelectedDate(undefined); setSelectedTime(undefined);}} value={selectedDoctorId}>
                                    <SelectTrigger><SelectValue placeholder="Alege un medic" /></SelectTrigger>
                                    <SelectContent>
                                        {selectableDoctors.map(doc => <SelectItem key={doc.id} value={doc.id}>{doc.name} - {doc.specialization}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            {selectedDoctorId && (
                            <div>
                                <h3 className="text-lg font-semibold mb-2">2. Selectează serviciile</h3>
                                <div className="space-y-2">
                                    {doctorServices.map(service => (
                                        <div key={service.id} onClick={() => handleServiceToggle(service.id)} className={`p-3 rounded-md cursor-pointer border ${selectedServices.includes(service.id) ? 'border-primary bg-primary/10' : 'bg-muted/50'}`}>
                                            <div className="flex justify-between items-center">
                                                <span className="font-medium">{service.name}</span>
                                                <span className="text-sm text-primary">{service.price} RON</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">{service.duration} min</p>
                                        </div>
                                    ))}
                                    {doctorServices.length === 0 && <p className="text-sm text-center text-muted-foreground py-4">Acest medic nu are servicii definite.</p>}
                                </div>
                            </div>
                            )}
                            {selectedDoctorId && selectedServices.length > 0 && (
                            <div>
                                <h3 className="text-lg font-semibold mb-2">3. Selectează data</h3>
                                <Calendar 
                                    mode="single" 
                                    selected={selectedDate} 
                                    onSelect={(date) => {setSelectedDate(date); setSelectedTime(undefined);}} 
                                    className="rounded-md border"
                                    disabled={(date) => date < new Date(new Date().setDate(new Date().getDate() - 1))}
                                />
                            </div>
                            )}
                        </div>

                        {/* Right Side: Time Slots & Confirmation */}
                        <div className="space-y-6">
                            {selectedDate && (
                            <div>
                                <h3 className="text-lg font-semibold mb-2">4. Selectează ora (Durată totală: {totalDuration} min)</h3>
                                {timeSlots.length > 0 ? (
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                        {timeSlots.map(time => (
                                            <Button key={time} variant={selectedTime === time ? "default" : "outline"} onClick={() => setSelectedTime(time)}>{time}</Button>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-muted-foreground text-center p-4 border-2 border-dashed rounded-md">Nu sunt intervale disponibile pentru această zi. Te rog să selectezi altă dată sau alte servicii.</p>
                                )}
                            </div>
                            )}
                            {selectedTime && (
                            <div>
                                <Card className="bg-muted/50">
                                    <CardHeader><CardTitle>Sumarul programării</CardTitle></CardHeader>
                                    <CardContent className="space-y-2 text-sm">
                                        <p><strong>Medic:</strong> {selectedDoctor?.name}</p>
                                        <p><strong>Data:</strong> {selectedDate ? format(selectedDate, 'PPP') : ''}</p>
                                        <p><strong>Ora:</strong> {selectedTime}</p>
                                        <div>
                                            <p><strong>Servicii:</strong></p>
                                            <ul className="list-disc pl-5">
                                                {allServices.filter(s => selectedServices.includes(s.id)).map(s => <li key={s.id}>{s.name} ({s.price} RON)</li>)}
                                            </ul>
                                        </div>
                                        <div className="border-t pt-2 mt-2">
                                            <p className="font-bold flex justify-between">
                                                <span>Preț total:</span>
                                                <span>{totalPrice} RON</span>
                                            </p>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Button className="w-full mt-4" size="lg" onClick={handleSubmit} disabled={isSubmitting}>
                                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Confirmă programarea
                                </Button>
                            </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </ProtectedRoute>
    )
}

export default function BookAppointmentPage() {
    return (
        <Suspense fallback={<div className="flex items-center justify-center h-screen"><Loader2 className="h-16 w-16 animate-spin text-primary" /></div>}>
            <BookingForm />
        </Suspense>
    )
}
