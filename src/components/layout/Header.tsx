
"use client";

import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { Button, buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/shared/Logo';
import { User, LogOut, LayoutDashboard, Stethoscope, Calendar, Users, BriefcaseMedical, History, ShieldCheck, Clock, FileCog } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { cn } from '@/lib/utils';
import React from 'react';

export function Header() {
  const { user, logout, loading } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
  };

  const renderNavLinks = () => {
    if (!user) return null;

    switch (user.role) {
      case 'doctor':
        return (
          <>
            <Link href="/schedule" className={cn(buttonVariants({ variant: 'ghost' }))}><Calendar className="mr-2 h-4 w-4"/>Program</Link>
            <Link href="/services" className={cn(buttonVariants({ variant: 'ghost' }))}><BriefcaseMedical className="mr-2 h-4 w-4"/>Servicii</Link>
            <Link href="/patients" className={cn(buttonVariants({ variant: 'ghost' }))}><Users className="mr-2 h-4 w-4"/>Pacienți</Link>
          </>
        );
      case 'patient':
        return (
          <>
            <Link href="/appointments/book" className={cn(buttonVariants({ variant: 'ghost' }))}><Stethoscope className="mr-2 h-4 w-4"/>Programează-te</Link>
            <Link href="/history" className={cn(buttonVariants({ variant: 'ghost' }))}><History className="mr-2 h-4 w-4"/>Istoric</Link>
          </>
        );
       case 'front-desk':
        return (
          <>
            <Link href="/admin/schedule" className={cn(buttonVariants({ variant: 'ghost' }))}><Calendar className="mr-2 h-4 w-4"/>Calendar Global</Link>
            <Link href="/admin/patients" className={cn(buttonVariants({ variant: 'ghost' }))}><Users className="mr-2 h-4 w-4"/>Pacienți</Link>
            <Link href="/admin/doctors" className={cn(buttonVariants({ variant: 'ghost' }))}><Stethoscope className="mr-2 h-4 w-4"/>Medici</Link>
            <Link href="/admin/services" className={cn(buttonVariants({ variant: 'ghost' }))}><BriefcaseMedical className="mr-2 h-4 w-4"/>Servicii</Link>
            <Link href="/admin/working-hours" className={cn(buttonVariants({ variant: 'ghost' }))}><Clock className="mr-2 h-4 w-4"/>Orar Medici</Link>
          </>
        );
      default:
        return null;
    }
  };

  const renderDropdownNavLinks = () => {
    if (!user) return null;

    switch (user.role) {
      case 'doctor':
        return (
          <>
            <DropdownMenuLabel>Acțiuni Medic</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => router.push('/schedule')}><Calendar className="mr-2 h-4 w-4"/>Program</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push('/services')}><BriefcaseMedical className="mr-2 h-4 w-4"/>Servicii</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push('/patients')}><Users className="mr-2 h-4 w-4"/>Pacienți</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Acțiuni Pacient</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => router.push('/appointments/book')}><Stethoscope className="mr-2 h-4 w-4"/>Programează-te</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push('/history')}><History className="mr-2 h-4 w-4"/>Istoric</DropdownMenuItem>
          </>
        );
      case 'patient':
        return (
            <>
                <DropdownMenuItem onSelect={() => router.push('/appointments/book')}><Stethoscope className="mr-2 h-4 w-4"/>Programează-te</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push('/history')}><History className="mr-2 h-4 w-4"/>Istoric</DropdownMenuItem>
            </>
        );
      case 'front-desk':
        return (
            <>
                <DropdownMenuItem onSelect={() => router.push('/admin/schedule')}><Calendar className="mr-2 h-4 w-4"/>Calendar Global</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push('/admin/patients')}><Users className="mr-2 h-4 w-4"/>Pacienți</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push('/admin/doctors')}><Stethoscope className="mr-2 h-4 w-4"/>Medici</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push('/admin/services')}><BriefcaseMedical className="mr-2 h-4 w-4"/>Servicii</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push('/admin/working-hours')}><Clock className="mr-2 h-4 w-4"/>Orar Medici</DropdownMenuItem>
            </>
        );
      default:
        return null;
    }
  };

  return (
    <header className="bg-card shadow-md">
      <nav className="container mx-auto px-4 py-3 flex justify-between items-center">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold text-foreground">MediTrack</span>
          </Link>
          <div className="hidden lg:flex items-center gap-2">
            {renderNavLinks()}
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          {loading ? (
            <div className="h-8 w-24 bg-muted animate-pulse rounded-md" />
          ) : user ? (
            <>
            <AlertDialog>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center gap-2">
                     <span className="text-sm text-muted-foreground hidden lg:block">Bun venit, {user.name}</span>
                     <User className="h-5 w-5"/>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Contul meu</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => router.push('/dashboard')}>
                    <LayoutDashboard className="mr-2 h-4 w-4"/>
                    Panou de control
                  </DropdownMenuItem>
                   <DropdownMenuItem onSelect={() => router.push('/profile')}>
                    <FileCog className="mr-2 h-4 w-4"/>
                    Profilul meu
                  </DropdownMenuItem>
                  {user.role !== 'doctor' && renderDropdownNavLinks()}
                  <DropdownMenuSeparator />
                   {user.role === 'doctor' && (
                     <>
                        {renderDropdownNavLinks()}
                        <DropdownMenuSeparator />
                     </>
                    )}
                  <AlertDialogTrigger asChild>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Deconectare</span>
                    </DropdownMenuItem>
                  </AlertDialogTrigger>
                </DropdownMenuContent>
              </DropdownMenu>

              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Sunteți sigur că doriți să vă deconectați?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Va trebui să vă autentificați din nou pentru a accesa contul.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Anulează</AlertDialogCancel>
                  <AlertDialogAction onClick={handleLogout}>Da, deconectează-mă</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
              </AlertDialog>
            </>
          ) : (
            <>
              <Button onClick={() => router.push('/login')} variant="ghost">Autentificare</Button>
              <Button onClick={() => router.push('/register')}>Înregistrare</Button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
