
"use client";

import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog";
import { useState, useMemo, useEffect } from "react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { useToast } from "@/hooks/use-toast";
import type { Appointment, Service, User, Doctor } from "@/lib/types";
import { PlusCircle, DollarSign, Calendar, Users, Loader2 } from "lucide-react";
import { Checkbox } from "../ui/checkbox";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { parseISO, format } from 'date-fns';
import { ro } from 'date-fns/locale';
import { getAllAppointments, createAppointment } from "@/lib/services/appointmentService";
import { getAllUsers, createPatient, userExistsByEmail } from "@/lib/services/userService";
import { getAllServices } from "@/lib/services/serviceService";
import { getAllDoctors } from "@/lib/services/doctorService";

interface DoctorRevenue {
  name: string;
  total: number;
}

export function FrontDeskDashboard() {
  const { user, loading: userLoading } = useAuth();
  const { toast } = useToast();
  
  // Firestore data
  const [localAppointments, setLocalAppointments] = useState<Appointment[]>([]);
  const [localUsers, setLocalUsers] = useState<User[]>([]);
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal state
  const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
  const [patientType, setPatientType] = useState<'existing' | 'new'>('existing');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientEmail, setNewPatientEmail] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [newPatientDOB, setNewPatientDOB] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  
  const today = new Date().toISOString().split('T')[0];
  
  const fetchData = async () => {
    setIsLoading(true);
    try {
        const [apptsData, usersData, servicesData, doctorsData] = await Promise.all([
            getAllAppointments(),
            getAllUsers(),
            getAllServices(),
            getAllDoctors()
        ]);
        setLocalAppointments(apptsData);
        setLocalUsers(usersData);
        setAllServices(servicesData);
        setDoctors(doctorsData);

    } catch (error) {
        console.error("Error fetching dashboard data:", error);
        toast({ variant: "destructive", title: "Eroare", description: "Datele panoului de control nu au putut fi încărcate."});
    }
    setIsLoading(false);
  }
  
  useEffect(() => {
    fetchData();
  }, []);

  const todaysAppointments = localAppointments.filter(a => a.date === today);
  const doctorServices = useMemo(() => allServices.filter(s => s.doctorId === selectedDoctorId), [selectedDoctorId, allServices]);

  const { totalRevenue, monthlyRevenue, revenueByDoctor, monthlyChartData } = useMemo(() => {
    const now = new Date();
    const completedAppointments = localAppointments.filter(a => {
        const apptDate = parseISO(a.date);
        return a.status === 'completed' || (apptDate < now && a.status === 'scheduled');
    });

    let totalRevenue = 0;
    const revenueByDoctor: { [key: string]: number } = {};
    const monthlyData: { [key: string]: number } = {};

    completedAppointments.forEach(appt => {
      const apptRevenue = appt.serviceIds.reduce((sum, serviceId) => {
        const service = allServices.find(s => s.id === serviceId);
        return sum + (service?.price || 0);
      }, 0);
      
      totalRevenue += apptRevenue;
      
      if (revenueByDoctor[appt.doctorId]) {
        revenueByDoctor[appt.doctorId] += apptRevenue;
      } else {
        revenueByDoctor[appt.doctorId] = apptRevenue;
      }

      const apptDate = parseISO(appt.date);
      const monthKey = format(apptDate, 'MMM yyyy', { locale: ro });

      if (monthlyData[monthKey]) {
        monthlyData[monthKey] += apptRevenue;
      } else {
        monthlyData[monthKey] = apptRevenue;
      }
    });

    const revenueByDoctorList: DoctorRevenue[] = doctors.map(doc => ({
      name: doc.name,
      total: revenueByDoctor[doc.id] || 0
    }));

    const sortedMonthlyKeys = Object.keys(monthlyData).sort((a,b) => {
        const [monthA, yearA] = a.split(' ');
        const [monthB, yearB] = b.split(' ');
        const dateA = new Date(`${monthA} 1, ${yearA}`);
        const dateB = new Date(`${monthB} 1, ${yearB}`);
        return dateA.getTime() - dateB.getTime();
    }).slice(-6); // Last 6 months

    const monthlyChartData = sortedMonthlyKeys.map(key => ({
      name: key.split(' ')[0],
      total: monthlyData[key]
    }));

    const currentMonthKey = format(now, 'MMM yyyy', { locale: ro });
    const currentMonthRevenue = monthlyData[currentMonthKey] || 0;

    return { totalRevenue, monthlyRevenue: currentMonthRevenue, revenueByDoctor: revenueByDoctorList, monthlyChartData };
  }, [localAppointments, doctors, allServices]);


  const handleServiceToggle = (serviceId: string) => {
    setSelectedServices(prev =>
      prev.includes(serviceId) ? prev.filter(id => id !== serviceId) : [...prev, serviceId]
    );
  };
  
  const resetForm = () => {
    setPatientType('existing');
    setSelectedPatientId('');
    setNewPatientName('');
    setNewPatientEmail('');
    setNewPatientPhone('');
    setNewPatientDOB('');
    setSelectedDoctorId('');
    setAppointmentDate('');
    setAppointmentTime('');
    setSelectedServices([]);
    setIsNewAppointmentOpen(false);
  }

  const handleSaveNewAppointment = async () => {
      const isExistingPatient = patientType === 'existing';
      if ((isExistingPatient && !selectedPatientId) || (!isExistingPatient && (!newPatientName || !newPatientEmail)) || !selectedDoctorId || !appointmentDate || !appointmentTime || selectedServices.length === 0) {
          toast({ variant: "destructive", title: "Informații incomplete", description: "Vă rugăm completați toate câmpurile obligatorii."});
          return;
      }

      try {
        let patient: Partial<User> & {id: string};
        let patientNameForAppointment: string;
        let patientEmailForAppointment: string = "";

        if (isExistingPatient) {
            const existingPatient = localUsers.find(u => u.id === selectedPatientId)!;
            patient = existingPatient;
            patientNameForAppointment = existingPatient.name;
            patientEmailForAppointment = existingPatient.email;
        } else {
            // For new patients, we don't create a user doc anymore from here.
            // We just store the name and email on the appointment.
            patientNameForAppointment = newPatientName;
            patientEmailForAppointment = newPatientEmail.toLowerCase();
            patient = { id: "", name: patientNameForAppointment }; // Placeholder
        }

        const doctor = doctors.find(d => d.id === selectedDoctorId)!;

        const newAppointmentData: Omit<Appointment, 'id' | 'details'> = {
            patientId: patient.id, // Will be empty for new patients
            patientName: patientNameForAppointment,
            patientEmail: patientEmailForAppointment,
            doctorId: doctor.id,
            doctorName: doctor.name,
            serviceIds: selectedServices,
            date: appointmentDate,
            time: appointmentTime,
            status: 'scheduled'
        };

        await createAppointment(newAppointmentData);

        toast({ title: "Programare creată!", description: `Programarea pentru ${patientNameForAppointment} la ${doctor.name} a fost adăugată.` });
        fetchData();
        resetForm();
      } catch (error) {
        toast({ variant: "destructive", title: "Eroare la salvare", description: "Nu s-a putut crea programarea." });
      }
  }

  if (isLoading || userLoading) {
     return (
        <div className="flex justify-center items-center h-screen">
            <Loader2 className="h-16 w-16 animate-spin" />
        </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold">Panou de control recepție</h1>
        <p className="text-muted-foreground">Bun venit, {user?.name}. Aici este o prezentare generală a clinicii.</p>
      </div>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Încasări totale</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalRevenue} RON</div>
            <p className="text-xs text-muted-foreground">de la început</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Încasări luna curentă</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{monthlyRevenue} RON</div>
            <p className="text-xs text-muted-foreground">
              {format(new Date(), 'LLLL yyyy', {locale: ro})}
            </p>
          </CardContent>
        </Card>
         <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Programări azi</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todaysAppointments.length}</div>
            <p className="text-xs text-muted-foreground">total programări</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pacienți înregistrați</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{localUsers.filter(u => u.role === 'patient').length}</div>
            <p className="text-xs text-muted-foreground">în total în sistem</p>
          </CardContent>
        </Card>
      </div>

       <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Încasări lunare (ultimele 6 luni)</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false}/>
                <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value} RON`}/>
                <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: 'var(--radius)'
                    }} 
                    cursor={{fill: 'hsl(var(--muted))'}}
                />
                <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
         <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Încasări totale per medic</CardTitle>
          </CardHeader>
          <CardContent>
             <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medic</TableHead>
                    <TableHead className="text-right">Total Încasări</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {revenueByDoctor.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell className="text-right font-medium">{item.total} RON</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Programările de azi ({todaysAppointments.length})</CardTitle>
              <CardDescription>O listă cu toate programările pentru {new Date(today).toLocaleDateString('ro-RO', { year: 'numeric', month: 'long', day: 'numeric' })}.</CardDescription>
            </div>
            <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
              <DialogTrigger asChild>
                <Button><PlusCircle className="mr-2 h-4 w-4"/> Adaugă programare</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                  <DialogTitle>Creează o programare nouă</DialogTitle>
                  <DialogDescription>Completați detaliile de mai jos pentru a crea o programare nouă.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-6 py-4 max-h-[70vh] overflow-y-auto pr-3">
                    {/* Patient Selection */}
                    <div className="space-y-2">
                        <Label>Tip Pacient</Label>
                        <Select onValueChange={(v) => setPatientType(v as any)} value={patientType}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="existing">Pacient existent</SelectItem>
                                <SelectItem value="new">Pacient nou</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {patientType === 'existing' ? (
                        <div className="space-y-2">
                            <Label>Nume Pacient</Label>
                            <Select onValueChange={setSelectedPatientId} value={selectedPatientId}>
                                <SelectTrigger><SelectValue placeholder="Selectează un pacient..." /></SelectTrigger>
                                <SelectContent>
                                    {localUsers.filter(u => u.role === 'patient').map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    ) : (
                       <Card className="p-4 bg-muted/50">
                        <h4 className="text-lg font-semibold mb-4">Detalii Pacient Nou</h4>
                        <div className="grid grid-cols-2 gap-4">
                           <div className="space-y-2">
                             <Label htmlFor="new-patient-name">Nume complet *</Label>
                             <Input id="new-patient-name" value={newPatientName} onChange={(e) => setNewPatientName(e.target.value)} placeholder="ex: Ion Popescu"/>
                           </div>
                            <div className="space-y-2">
                             <Label htmlFor="new-patient-email">Email *</Label>
                             <Input id="new-patient-email" type="email" value={newPatientEmail} onChange={(e) => setNewPatientEmail(e.target.value)} placeholder="ex: ion.popescu@email.com"/>
                           </div>
                           <div className="space-y-2">
                             <Label htmlFor="new-patient-phone">Telefon</Label>
                             <Input id="new-patient-phone" type="tel" value={newPatientPhone} onChange={(e) => setNewPatientPhone(e.target.value)} />
                           </div>
                           <div className="space-y-2">
                             <Label htmlFor="new-patient-dob">Data nașterii</Label>
                             <Input id="new-patient-dob" type="date" value={newPatientDOB} onChange={(e) => setNewPatientDOB(e.target.value)} />
                           </div>
                        </div>
                       </Card>
                    )}
                    
                    {/* Appointment Details */}
                    <Card className="p-4">
                     <h4 className="text-lg font-semibold mb-4">Detalii Programare</h4>
                     <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Medic *</Label>
                            <Select onValueChange={(v) => { setSelectedDoctorId(v); setSelectedServices([]); }} value={selectedDoctorId}>
                                <SelectTrigger><SelectValue placeholder="Selectează un medic..." /></SelectTrigger>
                                <SelectContent>
                                    {doctors.map(d => <SelectItem key={d.id} value={d.id}>{d.name} - {d.specialization}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        
                        {selectedDoctorId && (
                            <div className="space-y-2">
                                <Label>Servicii *</Label>
                                <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto p-2 border rounded-md">
                                    {doctorServices.map(service => (
                                        <div key={service.id} className="flex items-center space-x-2">
                                            <Checkbox 
                                                id={`service-frond-desk-${service.id}`} 
                                                onCheckedChange={() => handleServiceToggle(service.id)}
                                                checked={selectedServices.includes(service.id)}
                                            />
                                            <label htmlFor={`service-frond-desk-${service.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">{service.name}</label>
                                        </div>
                                    ))}
                                    {doctorServices.length === 0 && <p className="text-sm text-muted-foreground text-center col-span-2">Acest medic nu are servicii definite.</p>}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="appt-date">Data *</Label>
                            <Input id="appt-date" type="date" value={appointmentDate} onChange={e => setAppointmentDate(e.target.value)} />
                        </div>
                            <div className="space-y-2">
                            <Label htmlFor="appt-time">Ora *</Label>
                            <Input id="appt-time" type="time" value={appointmentTime} onChange={e => setAppointmentTime(e.target.value)} />
                        </div>
                        </div>
                     </div>
                    </Card>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline" onClick={resetForm}>Anulează</Button>
                  </DialogClose>
                  <Button onClick={handleSaveNewAppointment}>Salvează programarea</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ora</TableHead>
                <TableHead>Pacient</TableHead>
                <TableHead>Medic</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {todaysAppointments.length > 0 ? (
                todaysAppointments.sort((a,b) => a.time.localeCompare(b.time)).map(appt => (
                  <TableRow key={appt.id}>
                    <TableCell className="font-mono">{appt.time}</TableCell>
                    <TableCell>{appt.patientName}</TableCell>
                    <TableCell>{appt.doctorName}</TableCell>
                    <TableCell>
                      <Badge variant={appt.status === 'scheduled' ? 'default' : appt.status === 'cancelled' ? 'destructive' : 'secondary'}>{appt.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="text-center h-24">Nicio programare pentru astăzi.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
