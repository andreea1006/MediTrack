
"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import type { Service, Doctor } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PlusCircle, Pencil, Trash2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getDoctorByUserId } from "@/lib/services/doctorService";
import { getServicesByDoctorId, createService, updateService, deleteService } from "@/lib/services/serviceService";

export default function ServicesPage() {
  const { user, loading: userLoading } = useAuth();
  const { toast } = useToast();
  
  const [doctorInfo, setDoctorInfo] = useState<Doctor | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);


  const fetchDoctorAndServices = async () => {
      if (!user) return;
      setIsLoading(true);
      try {
        const doctorData = await getDoctorByUserId(user.id);

        if (doctorData) {
            setDoctorInfo(doctorData);
            const servicesData = await getServicesByDoctorId(doctorData.id);
            setServices(servicesData);
        }
      } catch(error) {
        console.error("Error fetching services: ", error);
        toast({ variant: "destructive", title: "Eroare", description: "Nu s-au putut încărca serviciile." });
      } finally {
        setIsLoading(false);
      }
  }

  useEffect(() => {
    if(!userLoading && user) {
        fetchDoctorAndServices();
    }
  }, [user, userLoading]);

  const handleSaveService = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!doctorInfo) return;

    const formData = new FormData(e.currentTarget);
    const serviceData = {
      doctorId: doctorInfo.id,
      name: formData.get("name") as string,
      description: formData.get("description") as string,
      price: Number(formData.get("price")),
      duration: Number(formData.get("duration")),
    };

    try {
        if (selectedService) {
          await updateService(selectedService.id, serviceData);
          toast({ title: "Serviciu actualizat", description: `Serviciul ${serviceData.name} a fost modificat.`});
        } else {
          await createService(serviceData);
          toast({ title: "Serviciu adăugat", description: `Serviciul ${serviceData.name} a fost adăugat.`});
        }
        
        fetchDoctorAndServices();
        setIsDialogOpen(false);
        setSelectedService(null);
    } catch (error) {
        console.error("Error saving service:", error);
        toast({ variant: "destructive", title: "Eroare la salvare", description: "Nu s-a putut salva serviciul."});
    }
  };
  
  const handleDeleteService = async (serviceId: string) => {
    if(window.confirm("Sunteți sigur că doriți să ștergeți acest serviciu?")) {
        try {
            await deleteService(serviceId);
            toast({ title: "Serviciu șters", description: "Serviciul a fost eliminat din sistem."});
            fetchDoctorAndServices();
        } catch (error) {
            console.error("Error deleting service:", error);
            toast({ variant: "destructive", title: "Eroare la ștergere", description: "Nu s-a putut șterge serviciul."});
        }
    }
  }

  const openDialogForEdit = (service: Service) => {
    setSelectedService(service);
    setIsDialogOpen(true);
  }

  const openDialogForNew = () => {
    setSelectedService(null);
    setIsDialogOpen(true);
  }

  if (isLoading || userLoading) {
    return (
        <ProtectedRoute allowedRoles={['doctor']}>
            <div className="flex justify-center items-center h-screen">
                <Loader2 className="h-16 w-16 animate-spin" />
            </div>
        </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={['doctor']}>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold">Gestionați serviciile</h1>
            <p className="text-muted-foreground">Aici puteți adăuga, edita sau elimina serviciile pe care le oferiți.</p>
          </div>
          <Button onClick={openDialogForNew}><PlusCircle className="mr-2 h-4 w-4"/> Adaugă serviciu nou</Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nume</TableHead>
                  <TableHead>Durată (min)</TableHead>
                  <TableHead>Preț (RON)</TableHead>
                  <TableHead className="text-right">Acțiuni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map(service => (
                  <TableRow key={service.id}>
                    <TableCell className="font-medium">{service.name}</TableCell>
                    <TableCell>{service.duration}</TableCell>
                    <TableCell>{service.price} RON</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openDialogForEdit(service)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDeleteService(service.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {services.length === 0 && (
                    <TableRow>
                        <TableCell colSpan={4} className="text-center h-24">Nu aveți servicii definite.</TableCell>
                    </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedService ? 'Editează serviciu' : 'Adaugă serviciu nou'}</DialogTitle>
              <DialogDescription>
                Completați detaliile pentru serviciul de mai jos.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveService} className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">Nume</Label>
                <Input id="name" name="name" defaultValue={selectedService?.name} className="col-span-3" required />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="description" className="text-right">Descriere</Label>
                <Textarea id="description" name="description" defaultValue={selectedService?.description} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="duration" className="text-right">Durată (min)</Label>
                <Input id="duration" name="duration" type="number" defaultValue={selectedService?.duration} className="col-span-3" required/>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="price" className="text-right">Preț (RON)</Label>
                <Input id="price" name="price" type="number" defaultValue={selectedService?.price} className="col-span-3" required/>
              </div>
              <DialogFooter>
                <Button type="submit">Salvează modificările</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  );
}
