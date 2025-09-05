
"use client";

import { useState, useEffect } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import type { Doctor, DoctorSchedule } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlusCircle, Trash2, Loader2 } from 'lucide-react';
import { getAllDoctors } from '@/lib/services/doctorService';
import { getScheduleForDoctor, saveScheduleForDoctor } from '@/lib/services/scheduleService';

const WEEK_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_NAMES: { [key: string]: string } = {
    monday: 'Luni',
    tuesday: 'Marți',
    wednesday: 'Miercuri',
    thursday: 'Joi',
    friday: 'Vineri',
    saturday: 'Sâmbătă',
    sunday: 'Duminică'
};

export default function AdminWorkingHoursPage() {
    const { toast } = useToast();
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    
    const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
    const [schedule, setSchedule] = useState<DoctorSchedule['availability'] | null>(null);

    useEffect(() => {
        const fetchDoctorsData = async () => {
            setIsLoading(true);
            try {
                const fetchedDoctors = await getAllDoctors();
                setDoctors(fetchedDoctors);
            } catch (error) {
                console.error("Error fetching doctors:", error);
                toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca medicii." });
            }
            setIsLoading(false);
        };
        fetchDoctorsData();
    }, [toast]);

    useEffect(() => {
        const fetchScheduleData = async () => {
            if (!selectedDoctorId) {
                setSchedule(null);
                return;
            }
            setIsLoading(true);
            try {
                const fetchedSchedule = await getScheduleForDoctor(selectedDoctorId);
                setSchedule(fetchedSchedule);
            } catch (error) {
                console.error("Error fetching schedule:", error);
                toast({ variant: "destructive", title: "Eroare", description: "Nu s-a putut încărca orarul." });
            }
            setIsLoading(false);
        };
        fetchScheduleData();
    }, [selectedDoctorId, toast]);
    
    
    const updateSchedule = (day: string, index: number, field: 'start' | 'end', value: string) => {
        if (!schedule) return;
        const newSchedule = { ...schedule };
        const dayIntervals = [...(newSchedule[day] || [])];
        dayIntervals[index] = { ...dayIntervals[index], [field]: value };
        newSchedule[day] = dayIntervals;
        setSchedule(newSchedule);
    };

    const addInterval = (day: string) => {
        if (!schedule) return;
        const newSchedule = { ...schedule };
        const dayIntervals = newSchedule[day] ? [...newSchedule[day]!] : [];
        dayIntervals.push({ start: '09:00', end: '17:00' });
        newSchedule[day] = dayIntervals;
        setSchedule(newSchedule);
    };

    const removeInterval = (day: string, index: number) => {
        if (!schedule) return;
        const newSchedule = { ...schedule };
        const dayIntervals = [...(newSchedule[day] || [])];
        dayIntervals.splice(index, 1);
        newSchedule[day] = dayIntervals.length > 0 ? dayIntervals : null;
        setSchedule(newSchedule);
    };

    const handleSaveChanges = async () => {
        if (!selectedDoctorId || !schedule) return;
        setIsSaving(true);
        try {
            await saveScheduleForDoctor(selectedDoctorId, schedule);
            toast({
                title: "Program salvat!",
                description: `Orarul pentru medicul selectat a fost actualizat cu succes.`
            });
        } catch (error) {
             console.error("Error saving schedule:", error);
             toast({ variant: "destructive", title: "Eroare", description: "Nu s-a putut salva orarul." });
        }
        setIsSaving(false);
    };

    return (
        <ProtectedRoute allowedRoles={['front-desk']}>
            <div className="space-y-8 max-w-4xl mx-auto">
                <div>
                    <h1 className="text-4xl font-bold">Gestionare Orar Medici</h1>
                    <p className="text-muted-foreground">Selectați un medic și editați programul de lucru săptămânal.</p>
                </div>
                
                <div className="flex gap-4 items-end">
                    <div className="flex-grow">
                      <Label>Selectează un medic</Label>
                      <Select onValueChange={setSelectedDoctorId} value={selectedDoctorId} disabled={isLoading}>
                          <SelectTrigger>
                              <SelectValue placeholder="Alege un medic..." />
                          </SelectTrigger>
                          <SelectContent>
                              {doctors.map(doc => (
                                  <SelectItem key={doc.id} value={doc.id}>{doc.name}</SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={handleSaveChanges} disabled={!selectedDoctorId || isSaving || isLoading}>
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Salvează modificările
                    </Button>
                </div>

                {isLoading && selectedDoctorId && (
                     <div className="flex justify-center items-center h-96">
                        <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                )}

                {!isLoading && selectedDoctorId && schedule && (
                <Card>
                    <CardHeader>
                        <CardTitle>Program pentru {doctors.find(d => d.id === selectedDoctorId)?.name}</CardTitle>
                        <CardDescription>Setați intervalele orare pentru fiecare zi. Lăsați gol pentru a marca o zi ca fiind liberă.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                       {WEEK_DAYS.map(day => (
                           <div key={day} className="space-y-3 p-4 border rounded-lg bg-muted/30">
                               <div className="flex justify-between items-center">
                                   <h3 className="text-lg font-semibold">{DAY_NAMES[day]}</h3>
                                   <Button size="sm" variant="outline" onClick={() => addInterval(day)}>
                                       <PlusCircle className="h-4 w-4 mr-2" /> Adaugă interval
                                   </Button>
                               </div>

                               {schedule[day] && schedule[day]!.length > 0 ? (
                                   schedule[day]!.map((interval, index) => (
                                       <div key={index} className="flex items-center gap-4 pl-4">
                                          <Label htmlFor={`${day}-${index}-start`} className="w-16">De la</Label>
                                          <Input 
                                              type="time" 
                                              id={`${day}-${index}-start`} 
                                              value={interval.start}
                                              onChange={(e) => updateSchedule(day, index, 'start', e.target.value)}
                                          />
                                          <Label htmlFor={`${day}-${index}-end`} className="w-16">Până la</Label>
                                          <Input 
                                              type="time" 
                                              id={`${day}-${index}-end`}
                                              value={interval.end}
                                              onChange={(e) => updateSchedule(day, index, 'end', e.target.value)}
                                          />
                                          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => removeInterval(day, index)}>
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                       </div>
                                   ))
                               ) : (
                                   <p className="text-sm text-muted-foreground text-center py-2">Zi liberă</p>
                               )}
                           </div>
                       ))}
                    </CardContent>
                </Card>
                )}

                {!selectedDoctorId && !isLoading && (
                    <Card className="flex items-center justify-center h-96">
                        <CardContent className="text-center p-6">
                            <p className="text-muted-foreground">Vă rugăm să selectați un medic pentru a-i edita programul.</p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </ProtectedRoute>
    );
}
