
"use client";

import { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import type { Doctor, User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle, Pencil, Trash2, Loader2, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getDoctorsWithUsers, updateDoctorWithUser, deleteDoctorWithUser, createDoctorWithAuth } from "@/lib/services/doctorService";
import { useAuth } from "@/hooks/useAuth";


const generatePassword = () => {
    const length = 10;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&";
    let retVal = "";
    for (let i = 0, n = charset.length; i < length; ++i) {
        retVal += charset.charAt(Math.floor(Math.random() * n));
    }
    return retVal;
};

export default function AdminDoctorsPage() {
  const { user: adminUser, reauthenticateAdmin } = useAuth();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const { toast } = useToast();

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const { doctors, users } = await getDoctorsWithUsers();
      setDoctors(doctors);
      setUsers(users);
    } catch (error) {
      console.error("Error fetching data: ", error);
      toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca datele." });
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveDoctor = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    const formData = new FormData(e.currentTarget);

    if (selectedDoctor) {
      // Editing existing doctor
      const doctorData = {
          name: formData.get("name") as string,
          specialization: formData.get("specialization") as string,
      };
      const userData = {
          name: formData.get("name") as string,
      };
      try {
        await updateDoctorWithUser(selectedDoctor.id, selectedDoctor.userId, {name: doctorData.name, specialization: doctorData.specialization}, {name: userData.name});
        toast({ title: "Medic actualizat", description: `Datele pentru ${doctorData.name} au fost modificate.` });
        fetchData();
        setIsDialogOpen(false);
        setSelectedDoctor(null);
      } catch (error: any) {
        console.error("Error updating doctor: ", error);
        toast({ variant: "destructive", title: "Eroare la actualizare", description: "Medicul nu a putut fi actualizat." });
      } finally {
        setIsSaving(false);
      }
    } else {
      // Adding new doctor
      const doctorData = {
        name: formData.get("name") as string,
        email: (formData.get("email") as string).toLowerCase(),
        password: formData.get("password") as string,
        specialization: formData.get("specialization") as string,
      };

       try {
        if (!adminUser) throw new Error("Administratorul nu este autentificat.");
        
        await createDoctorWithAuth(doctorData, adminUser);

        toast({ title: "Medic adăugat", description: `${doctorData.name} a fost adăugat și contul a fost creat.` });
        fetchData();
        setIsDialogOpen(false);
        setSelectedDoctor(null);
      } catch (error: any) {
          console.error("Error saving doctor: ", error);
          toast({ variant: "destructive", title: "Eroare la salvare", description: error.message });
      } finally {
          setIsSaving(false);
          if (adminUser) {
              await reauthenticateAdmin();
          }
      }
    }
  };
  
  const handleDeleteDoctor = async (doctor: Doctor) => {
     if (window.confirm(`Sunteți sigur că doriți să ștergeți medicul ${doctor.name}? Această acțiune este ireversibilă.`)) {
        try {
            await deleteDoctorWithUser(doctor.id, doctor.userId);
            toast({ title: "Medic șters", description: `${doctor.name} a fost eliminat din sistem.`});
            fetchData();
        } catch (error) {
            console.error("Error deleting doctor: ", error);
            toast({ variant: "destructive", title: "Eroare", description: "Medicul nu a putut fi șters." });
        }
    }
  }

  const openDialogForEdit = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setIsDialogOpen(true);
  }

  const openDialogForNew = () => {
    setSelectedDoctor(null);
    setGeneratedPassword(generatePassword());
    setIsDialogOpen(true);
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedPassword);
    toast({ title: "Copiat!", description: "Parola a fost copiată în clipboard." });
  }

  const getUserForDoctor = (doctorId: string) => users.find(u => u.id === doctorId);

  return (
    <ProtectedRoute allowedRoles={['front-desk']}>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold">Gestionare Medici</h1>
            <p className="text-muted-foreground">Adaugă, editează sau șterge medici din sistem.</p>
          </div>
          <Button onClick={openDialogForNew}><PlusCircle className="mr-2 h-4 w-4"/> Adaugă Medic</Button>
        </div>

        <Card>
          <CardContent className="p-0">
             {isLoading ? (
                <div className="flex justify-center items-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin" />
                </div>
            ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nume</TableHead>
                  <TableHead>Specializare</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Acțiuni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doctors.map(doctor => {
                    const user = getUserForDoctor(doctor.userId);
                    return (
                      <TableRow key={doctor.id}>
                        <TableCell className="font-medium">{doctor.name}</TableCell>
                        <TableCell>{doctor.specialization}</TableCell>
                        <TableCell>{user?.email ?? 'N/A'}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => openDialogForEdit(doctor)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDeleteDoctor(doctor)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                })}
              </TableBody>
            </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={isDialogOpen} onOpenChange={(isOpen) => { if(!isSaving) { setIsDialogOpen(isOpen); if(!isOpen) setSelectedDoctor(null); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedDoctor ? 'Editează Medic' : 'Adaugă Medic Nou'}</DialogTitle>
              { !selectedDoctor && 
                <DialogDescription>
                    Se va crea un cont nou pentru medic. Comunicați-i parola temporară pentru a se putea autentifica.
                </DialogDescription>
               }
            </DialogHeader>
            <form onSubmit={handleSaveDoctor} className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">Nume</Label>
                <Input id="name" name="name" defaultValue={selectedDoctor?.name} className="col-span-3" required/>
              </div>
               <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="email" className="text-right">Email</Label>
                <Input id="email" name="email" type="email" defaultValue={getUserForDoctor(selectedDoctor?.userId ?? '')?.email} className="col-span-3" required disabled={!!selectedDoctor}/>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="specialization" className="text-right">Specializare</Label>
                <Input id="specialization" name="specialization" defaultValue={selectedDoctor?.specialization} className="col-span-3" required/>
              </div>
               { !selectedDoctor && (
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="password" className="text-right">Parolă temporară</Label>
                    <div className="col-span-3 flex items-center gap-2">
                        <Input id="password" name="password" type="text" value={generatedPassword} readOnly/>
                        <Button type="button" variant="outline" size="icon" onClick={copyToClipboard}><Copy className="h-4 w-4"/></Button>
                    </div>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)} disabled={isSaving}>Anulează</Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Salvează
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  );
}
