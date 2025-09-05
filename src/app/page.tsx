
"use client";

import { useState, useMemo, useEffect } from 'react';
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { Doctor, Service, DoctorSchedule } from '@/lib/types';
import Link from 'next/link';
import { Stethoscope, Search, CalendarDays, Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { getAllDoctors } from '@/lib/services/doctorService';
import { getAllServices } from '@/lib/services/serviceService';
import { getAllSchedules } from '@/lib/services/scheduleService';
import { useAuth } from '@/hooks/useAuth';

const weekDays = [
    { value: 'monday', label: 'Luni' },
    { value: 'tuesday', label: 'Marți' },
    { value: 'wednesday', label: 'Miercuri' },
    { value: 'thursday', label: 'Joi' },
    { value: 'friday', label: 'Vineri' },
    { value: 'saturday', label: 'Sâmbătă' },
    { value: 'sunday', label: 'Duminică' },
];

const getInitials = (name: string) => {
    const nameParts = name.replace("Dr. ", "").split(" ");
    if (nameParts.length > 1) {
        return `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`;
    }
    return nameParts[0].substring(0, 2);
};


export default function Home() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [doctorSchedules, setDoctorSchedules] = useState<DoctorSchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState('all');
  const [selectedDay, setSelectedDay] = useState('all');

  useEffect(() => {
    const fetchData = async () => {
        setIsLoading(true);
        try {
             const [doctorsData, servicesData, schedulesData] = await Promise.all([
                getAllDoctors(),
                getAllServices(),
                getAllSchedules()
            ]);
            setDoctors(doctorsData);
            setServices(servicesData);
            setDoctorSchedules(schedulesData);
        } catch (error) {
            console.error("Error fetching homepage data:", error);
        } finally {
            setIsLoading(false);
        }
    };
    fetchData();
  }, []);
  
  const availableSpecializations = useMemo(() => {
    const specializations = doctors.map(doctor => doctor.specialization);
    return [...new Set(specializations)];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    return doctors.filter(doctor => {
      const nameMatch = doctor.name.toLowerCase().includes(searchTerm.toLowerCase());
      const specializationMatch = selectedSpecialization === 'all' || doctor.specialization === selectedSpecialization;
      const dayMatch = selectedDay === 'all' || (doctorSchedules.find(s => s.doctorId === doctor.id)?.availability[selectedDay] ?? null) !== null;

      return nameMatch && specializationMatch && dayMatch;
    });
  }, [searchTerm, selectedSpecialization, selectedDay, doctors, doctorSchedules]);

  const renderDoctorList = () => {
    if (isLoading) {
      return (
        <div className="flex justify-center items-center h-64">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      );
    }

    return (
    <>
        <div className="mb-6 p-4 border rounded-lg bg-muted/50 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                    placeholder="Caută medic după nume..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                />
                </div>
                <Select onValueChange={setSelectedSpecialization} value={selectedSpecialization}>
                <SelectTrigger><SelectValue placeholder="Filtrează după specializare..." /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Toate specializările</SelectItem>
                    {availableSpecializations.map(spec => <SelectItem key={spec} value={spec}>{spec}</SelectItem>)}
                </SelectContent>
                </Select>
                <Select onValueChange={setSelectedDay} value={selectedDay}>
                <SelectTrigger>
                    <div className="flex items-center gap-2">
                        <CalendarDays className="h-5 w-5 text-muted-foreground" />
                        <SelectValue placeholder="Filtrează după zi..." />
                    </div>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Orice zi</SelectItem>
                    {weekDays.map(day => <SelectItem key={day.value} value={day.value}>{day.label}</SelectItem>)}
                </SelectContent>
                </Select>
            </div>
        </div>
        <Accordion type="single" collapsible className="w-full">
            {filteredDoctors.map((doctor) => {
            const doctorServices = services.filter(s => s.doctorId === doctor.id);
            const bookLink = user ? `/appointments/book?doctorId=${doctor.id}` : '/login';

            return (
                <AccordionItem value={`item-${doctor.id}`} key={doctor.id}>
                <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-4 w-full pr-4">
                    <Avatar className="h-16 w-16">
                        <AvatarFallback>{getInitials(doctor.name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 text-left">
                        <h3 className="text-xl font-semibold">{doctor.name}</h3>
                        <p className="text-primary font-medium">{doctor.specialization}</p>
                    </div>
                    <Link href={bookLink} onClick={(e) => e.stopPropagation()} className={buttonVariants()}>
                        Programează acum
                    </Link>
                    </div>
                </AccordionTrigger>
                <AccordionContent>
                    <div className="pl-4 pr-4 pb-4 pt-2 bg-muted/50 rounded-b-md">
                    <h4 className="font-semibold text-md mb-2">Servicii:</h4>
                    {doctorServices.length > 0 ? (
                        <Table>
                            <TableHeader>
                            <TableRow>
                                <TableHead>Serviciu</TableHead>
                                <TableHead>Durată</TableHead>
                                <TableHead className="text-right">Preț</TableHead>
                            </TableRow>
                            </TableHeader>
                            <TableBody>
                            {doctorServices.map(service => (
                                <TableRow key={service.id}>
                                <TableCell className="font-medium">{service.name}</TableCell>
                                <TableCell>{service.duration} min</TableCell>
                                <TableCell className="text-right">{service.price} RON</TableCell>
                                </TableRow>
                            ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <p className="text-muted-foreground italic">Acest medic nu are servicii listate.</p>
                    )}
                    </div>
                </AccordionContent>
                </AccordionItem>
            );
            })}
        </Accordion>
        {filteredDoctors.length === 0 && !isLoading && (
            <div className="text-center py-10">
                <p className="text-muted-foreground">Niciun medic nu corespunde filtrelor selectate.</p>
            </div>
        )}
      </>
    )

  }

  return (
    <div className="space-y-12">
      <section className="text-center bg-card p-10 rounded-xl shadow-lg">
        <h1 className="text-5xl font-bold text-primary mb-4">Bun venit la MediTrack</h1>
        <p className="text-xl text-muted-foreground mb-6">Sănătatea ta, prioritatea noastră. Programează cu ușurință consultații la specialiști de top.</p>
        <Link href={user ? "/appointments/book" : "/login"} className={buttonVariants({ size: "lg" })}>
          Programează o consultație
        </Link>
      </section>

      <section id="doctors-and-services">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl flex items-center gap-2">
              <Stethoscope className="w-8 h-8 text-primary" /> Medicii și serviciile noastre
            </CardTitle>
          </CardHeader>
          <CardContent>
            {renderDoctorList()}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
