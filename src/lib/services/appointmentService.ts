
import { db } from '@/lib/firebase';
import type { Appointment } from '@/lib/types';
import { collection, getDocs, doc, getDoc, addDoc, updateDoc, query, where } from 'firebase/firestore';

const appointmentsCollection = collection(db, 'appointments');

export const getAllAppointments = async (): Promise<Appointment[]> => {
    const snapshot = await getDocs(appointmentsCollection);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
};

export const getAppointmentById = async (id: string): Promise<Appointment | null> => {
    const docRef = doc(db, 'appointments', id);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as Appointment : null;
};

export const getAppointmentsByDoctorId = async (doctorId: string): Promise<Appointment[]> => {
    const q = query(appointmentsCollection, where("doctorId", "==", doctorId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
}

export const getAppointmentsByPatientId = async (patientId: string): Promise<Appointment[]> => {
    const q = query(appointmentsCollection, where("patientId", "==", patientId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
};

export const createAppointment = async (data: Omit<Appointment, 'id' | 'details'>): Promise<Appointment> => {
    const docRef = await addDoc(appointmentsCollection, data);
    return { id: docRef.id, ...data };
};

export const updateAppointment = async (id: string, data: Partial<Appointment>): Promise<void> => {
    const docRef = doc(db, 'appointments', id);
    await updateDoc(docRef, data);
};

export const cancelAppointment = async (id: string): Promise<void> => {
    await updateAppointment(id, { status: 'cancelled' });
}
