
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileCog, LockKeyhole } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { updateUser } from "@/lib/services/userService";

const profileSchema = z.object({
  name: z.string().min(2, { message: "Numele trebuie să aibă cel puțin 2 caractere." }),
  email: z.string().email(),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, { message: "Parola curentă este obligatorie." }),
  newPassword: z.string().min(8, { message: "Parola nouă trebuie să aibă cel puțin 8 caractere." }),
  confirmPassword: z.string()
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Parolele nu se potrivesc.",
    path: ["confirmPassword"],
});


export default function ProfilePage() {
  const { user, loading: userLoading, setUser: setAuthUser, changePassword } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      dateOfBirth: "",
    },
  });

   const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        dateOfBirth: user.dateOfBirth || "",
      });
    }
  }, [user, profileForm]);

  async function onProfileSubmit(values: z.infer<typeof profileSchema>) {
    if (!user) return;
    setIsSubmitting(true);
    
    try {
      const updatedData = {
        name: values.name,
        phone: values.phone,
        dateOfBirth: values.dateOfBirth,
      };

      await updateUser(user.id, updatedData);
      
      const updatedUser = { ...user, ...updatedData };
      setAuthUser(updatedUser);

      toast({
        title: "Profil actualizat",
        description: "Datele tale personale au fost salvate cu succes.",
      });
    } catch (error) {
      console.error("Error updating profile: ", error);
      toast({
        variant: "destructive",
        title: "Eroare",
        description: "A apărut o problemă la actualizarea profilului.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function onChangePasswordSubmit(values: z.infer<typeof passwordSchema>) {
    setIsChangingPassword(true);
    try {
        await changePassword(values.currentPassword, values.newPassword);
        toast({
            title: "Parolă schimbată",
            description: "Parola a fost actualizată cu succes.",
        });
        passwordForm.reset();
    } catch (error: any) {
        toast({
            variant: "destructive",
            title: "Eroare la schimbarea parolei",
            description: error.message,
        });
    } finally {
        setIsChangingPassword(false);
    }
  }
  
  return (
    <ProtectedRoute>
       <div className="space-y-8">
        <div>
            <h1 className="text-4xl font-bold flex items-center gap-3"><FileCog className="w-10 h-10" /> Profilul meu</h1>
            <p className="text-muted-foreground">Vizualizează și editează datele tale personale și de securitate.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
            <Card>
            <CardHeader>
                <CardTitle>Date personale</CardTitle>
                <CardDescription>Asigură-te că datele tale sunt corecte și actualizate.</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...profileForm}>
                <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-6">
                    <FormField
                    control={profileForm.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Nume complet</FormLabel>
                        <FormControl>
                            <Input placeholder="Numele tău" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={profileForm.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                            <Input placeholder="adresa@email.com" {...field} disabled />
                        </FormControl>
                        <FormDescription>
                            Emailul nu poate fi modificat.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={profileForm.control}
                    name="phone"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Număr de telefon</FormLabel>
                        <FormControl>
                            <Input type="tel" placeholder="07XX XXX XXX" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    {user?.role === 'patient' && (
                        <>
                            <FormField
                                control={profileForm.control}
                                name="dateOfBirth"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Data nașterii</FormLabel>
                                    <FormControl>
                                        <Input type="date" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                        </>
                    )}
                    
                    <Button type="submit" className="w-full" disabled={isSubmitting || userLoading}>
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Salvează datele personale
                    </Button>
                </form>
                </Form>
            </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><LockKeyhole /> Schimbă parola</CardTitle>
                    <CardDescription>Pentru securitatea contului, alege o parolă puternică pe care nu o folosești în altă parte.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...passwordForm}>
                        <form onSubmit={passwordForm.handleSubmit(onChangePasswordSubmit)} className="space-y-6">
                             <FormField
                                control={passwordForm.control}
                                name="currentPassword"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Parola curentă</FormLabel>
                                    <FormControl>
                                        <Input type="password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                             <FormField
                                control={passwordForm.control}
                                name="newPassword"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Parola nouă</FormLabel>
                                    <FormControl>
                                        <Input type="password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                             <FormField
                                control={passwordForm.control}
                                name="confirmPassword"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Confirmă parola nouă</FormLabel>
                                    <FormControl>
                                        <Input type="password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                             <Button type="submit" className="w-full" disabled={isChangingPassword}>
                                {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Schimbă parola
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
      </div>
    </ProtectedRoute>
  );
}
