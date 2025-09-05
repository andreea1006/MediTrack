
"use client";

import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import type { User } from '@/lib/types';
import { Eye, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getPatientsForDoctor } from '@/lib/services/doctorService';

export default function PatientsPage() {
    const { user, loading: userLoading } = useAuth();
    const { toast } = useToast();

    const [myPatients, setMyPatients] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchPatients = async () => {
            if (!user || user.role !== 'doctor') return;
            setIsLoading(true);
            try {
                const patients = await getPatientsForDoctor(user.id);
                setMyPatients(patients);
            } catch (error) {
                console.error("Error fetching patients: ", error);
                toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca pacienții." });
            }
            setIsLoading(false);
        };

        if (!userLoading && user) {
            fetchPatients();
        }

    }, [user, userLoading, toast]);

    return (
        <ProtectedRoute allowedRoles={['doctor']}>
            <div className="space-y-8">
                <div>
                    <h1 className="text-4xl font-bold">Pacienții dumneavoastră</h1>
                    <p className="text-muted-foreground">Vizualizați și gestionați dosarele pacienților.</p>
                </div>
                <Card>
                    <CardHeader>
                        <CardTitle>Listă pacienți</CardTitle>
                        <CardDescription>O listă cu toți pacienții care au programat o consultație cu dumneavoastră.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <div className="flex justify-center items-center h-48">
                                <Loader2 className="h-8 w-8 animate-spin" />
                            </div>
                        ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nume</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead className="text-right">Acțiuni</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {myPatients.length > 0 ? myPatients.map((patient: User) => (
                                    <TableRow key={patient.id}>
                                        <TableCell className="font-medium">{patient.name}</TableCell>
                                        <TableCell>{patient.email}</TableCell>
                                        <TableCell className="text-right">
                                            <Link href={`/patients/${patient.id}`}>
                                                <Button variant="outline" size="sm">
                                                    <Eye className="mr-2 h-4 w-4"/>
                                                    Vezi istoric
                                                </Button>
                                            </Link>
                                        </TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-center h-24">Nu aveți încă dosare de pacienți.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </ProtectedRoute>
    );
}
