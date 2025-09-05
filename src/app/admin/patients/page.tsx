
"use client";

import { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle, Pencil, Trash2, Loader2, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getPatients, updateUser, deletePatient, createPatientWithAuth } from "@/lib/services/userService";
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

export default function AdminPatientsPage() {
  const { user: adminUser, reauthenticateAdmin } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const { toast } = useToast();

  const fetchPatientsData = async () => {
    setIsLoading(true);
    try {
      const patientsData = await getPatients();
      setUsers(patientsData);
    } catch (error) {
      console.error("Error fetching patients: ", error);
      toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca pacienții." });
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchPatientsData();
  }, []);

  const handleSaveUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    const formData = new FormData(e.currentTarget);
    
    try {
      if (selectedUser) {
        // Update existing user
        const userData = {
            name: formData.get("name") as string,
            dateOfBirth: formData.get("dateOfBirth") as string,
            phone: formData.get("phone") as string,
        };
        await updateUser(selectedUser.id, userData);
        toast({ title: "Pacient actualizat", description: `Datele pentru ${userData.name} au fost modificate.` });
      } else {
        // Create new user with auth
        const userData = {
            name: formData.get("name") as string,
            email: (formData.get("email") as string).toLowerCase(),
            password: formData.get("password") as string,
            dateOfBirth: formData.get("dateOfBirth") as string,
            phone: formData.get("phone") as string,
        };
        if (!adminUser) throw new Error("Administratorul nu este autentificat.");
        
        await createPatientWithAuth(userData.email, userData.password, { 
            name: userData.name,
            phone: userData.phone,
            dateOfBirth: userData.dateOfBirth
        }, adminUser);

        toast({ title: "Pacient creat", description: `Contul pentru ${userData.name} a fost creat cu succes.` });
      }
      
      fetchPatientsData();
      setIsDialogOpen(false);
      setSelectedUser(null);
    } catch (error: any) {
       toast({ variant: "destructive", title: "Eroare la salvare", description: error.message });
    } finally {
        setIsSaving(false);
        // Ensure admin is re-authenticated if they were signed out
        if (adminUser) {
          await reauthenticateAdmin();
        }
    }
  };
  
  const handleDeleteUser = async (userId: string) => {
    if (window.confirm("Sunteți sigur că doriți să ștergeți acest pacient? Această acțiune este ireversibilă și va șterge și contul de autentificare.")) {
        try {
            await deletePatient(userId);
            toast({ title: "Pacient șters", description: "Pacientul a fost eliminat din sistem." });
            fetchPatientsData();
        } catch (error: any) {
            toast({ variant: "destructive", title: "Eroare", description: `Pacientul nu a putut fi șters: ${error.message}` });
        }
    }
  };

  const openDialogForEdit = (user: User) => {
    setSelectedUser(user);
    setIsDialogOpen(true);
  };

  const openDialogForNew = () => {
    setSelectedUser(null);
    setGeneratedPassword(generatePassword());
    setIsDialogOpen(true);
  };
  
  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedPassword);
    toast({ title: "Copiat!", description: "Parola a fost copiată în clipboard." });
  }

  return (
    <ProtectedRoute allowedRoles={['front-desk']}>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold">Gestionare Pacienți</h1>
            <p className="text-muted-foreground">Adaugă, editează sau șterge pacienți din sistem.</p>
          </div>
          <Button onClick={openDialogForNew}><PlusCircle className="mr-2 h-4 w-4"/> Adaugă Pacient</Button>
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
                  <TableHead>Email</TableHead>
                  <TableHead>Telefon</TableHead>
                  <TableHead className="text-right">Acțiuni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map(user => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone ?? 'N/A'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openDialogForEdit(user)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDeleteUser(user.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={isDialogOpen} onOpenChange={(isOpen) => { if(!isSaving) { setIsDialogOpen(isOpen); if(!isOpen) setSelectedUser(null); } }}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>{selectedUser ? 'Editează Pacient' : 'Adaugă Pacient Nou'}</DialogTitle>
               { !selectedUser && 
                <DialogDescription>
                    Se va crea un cont nou pentru pacient. Comunicați-i parola temporară pentru a se putea autentifica.
                </DialogDescription>
               }
            </DialogHeader>
            <form onSubmit={handleSaveUser} className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">Nume</Label>
                <Input id="name" name="name" defaultValue={selectedUser?.name} className="col-span-3" required/>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="email" className="text-right">Email</Label>
                <Input id="email" name="email" type="email" defaultValue={selectedUser?.email} className="col-span-3" required disabled={!!selectedUser}/>
              </div>
               <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="phone" className="text-right">Telefon</Label>
                <Input id="phone" name="phone" type="tel" defaultValue={selectedUser?.phone} className="col-span-3"/>
              </div>
               <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="dateOfBirth" className="text-right">Data nașterii</Label>
                <Input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={selectedUser?.dateOfBirth} className="col-span-3"/>
              </div>
              { !selectedUser && (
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
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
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
